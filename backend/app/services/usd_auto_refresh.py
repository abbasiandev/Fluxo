from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings
from app.core.metrics import record_usd_check
from app.services.product import (
    ProductService,
    invalidate_catalog_price_cache,
    set_catalog_price_cache,
)

logger = logging.getLogger(__name__)

_LOCK = threading.Lock()
_SYNC_EVENT: Optional[threading.Event] = None
_in_flight = False
_persist_in_flight = False
_last_checked_monotonic = 0.0
_last_checked_at: Optional[str] = None
_last_refreshed_at: Optional[str] = None
_last_live_rate: Optional[int] = None
_last_synced_rate: Optional[int] = None
_last_rate_source = "configured"
_last_status = "idle"
_last_prices_snapshot: dict[str, float] = {}


def _infer_baseline_rate(
    overrides: dict[str, float],
    usd_map: dict[str, float],
    markup_percent: float,
) -> Optional[int]:
    if not overrides or not usd_map:
        return None
    from scripts.sync_prices import calculate_zarinpal_fee, resolve_product_markup_percent

    for slug in ("chatgpt-plus", "cursor-pro", "gemini-advanced", "grok-ai", "suno-ai-pro"):
        price = overrides.get(slug)
        usd_base = usd_map.get(slug)
        if price and usd_base and usd_base > 0:
            effective_markup = resolve_product_markup_percent(
                slug,
                usd_base,
                None if settings.price_use_tiered_strategy else markup_percent,
            )
            divisor = usd_base * (1.0 + effective_markup / 100.0)
            if divisor > 0:
                est_fee = calculate_zarinpal_fee(price)
                net = max(0.0, price - est_fee)
                return int(round(net / divisor))
    return None


def _persist_matches_async(matches: list, refreshed_rate: int, reason: str) -> None:
    global _persist_in_flight, _last_synced_rate, _last_refreshed_at, _last_status
    try:
        from scripts.sync_prices import (
            _match_and_update_database_from_catalog,
            write_database_overrides,
        )

        write_database_overrides(matches)
        updated_backend = _match_and_update_database_from_catalog(matches, minimum_score=0.62)
        with _LOCK:
            _last_synced_rate = refreshed_rate
            _last_refreshed_at = datetime.now(timezone.utc).isoformat()
            _last_status = "refreshed"
        logger.info(
            "USD live persist (%s): updated %s catalog and %s DB prices at rate=%s",
            reason,
            len(matches),
            updated_backend,
            refreshed_rate,
        )
    except Exception:
        with _LOCK:
            _last_status = "error"
        logger.exception("USD live persist (%s) failed", reason)
    finally:
        with _LOCK:
            _persist_in_flight = False


def ensure_live_catalog_prices(
    force: bool = False,
) -> tuple[dict[str, float], Optional[str], Optional[int], str]:
    """Fetch live USD/USDT rate and compute zero-loss prices immediately in RAM.

    Uses a single-flight event so concurrent visitors share one upstream FX fetch
    instead of spamming Nobitex/TGJU. Database persistence runs asynchronously
    so visitors never wait on remote database writes.
    """
    global _SYNC_EVENT, _in_flight, _persist_in_flight, _last_checked_monotonic
    global _last_checked_at, _last_refreshed_at, _last_live_rate, _last_synced_rate
    global _last_rate_source, _last_status, _last_prices_snapshot

    interval = max(1, int(settings.usd_auto_check_interval_seconds))
    now_mono = time.monotonic()

    wait_event: Optional[threading.Event] = None
    spawn_refresh = False
    with _LOCK:
        if not force and _last_prices_snapshot:
            if _last_checked_monotonic > 0 and (now_mono - _last_checked_monotonic) >= interval and _SYNC_EVENT is None:
                spawn_refresh = True
            snap = dict(_last_prices_snapshot)
            checked_at = _last_checked_at
            live_r = _last_live_rate
            rate_src = _last_rate_source
            if spawn_refresh:
                threading.Thread(
                    target=ensure_live_catalog_prices,
                    kwargs={"force": True},
                    name="usd-swr-refresh",
                    daemon=True,
                ).start()
            return snap, checked_at, live_r, rate_src
        if _SYNC_EVENT is not None:
            wait_event = _SYNC_EVENT
        else:
            _SYNC_EVENT = threading.Event()
            _in_flight = True

    if wait_event is not None:
        wait_event.wait(timeout=4.5)
        with _LOCK:
            if _last_prices_snapshot:
                return (
                    dict(_last_prices_snapshot),
                    _last_checked_at,
                    _last_live_rate,
                    _last_rate_source,
                )
        fallback_prices, fallback_updated = ProductService().list_catalog_price_overrides()
        return fallback_prices, fallback_updated, _last_live_rate, _last_rate_source

    try:
        from scripts.sync_prices import (
            build_usd_fallback_matches,
            fetch_daily_usd_rate,
            load_catalog,
            load_usd_pricing_map,
        )

        rate_url = (settings.usd_rate_source_url or "").strip()
        fallback_rate = int(settings.usd_to_toman_rate)
        live_rate, rate_source = fetch_daily_usd_rate(
            source_url=rate_url,
            fallback_rate=fallback_rate,
        )
        now_iso = datetime.now(timezone.utc).isoformat()
        if rate_source == "live":
            record_usd_check(live_rate)

        catalog = load_catalog()
        usd_map = load_usd_pricing_map()
        matches = sorted(
            build_usd_fallback_matches(
                catalog=catalog,
                existing_slugs=set(),
                usd_rate=live_rate,
                markup_percent=None if settings.price_use_tiered_strategy else settings.price_markup_percent,
                usd_map=usd_map,
            ),
            key=lambda item: item.catalog.slug or item.catalog.name,
        )
        live_prices = {m.catalog.slug: float(m.source.price) for m in matches}
        set_catalog_price_cache(live_prices, now_iso)

        should_persist = False
        min_delta = max(0, int(settings.usd_auto_refresh_min_delta_toman))
        with _LOCK:
            _last_checked_monotonic = time.monotonic()
            _last_checked_at = now_iso
            _last_live_rate = live_rate
            _last_rate_source = rate_source
            _last_prices_snapshot = dict(live_prices)
            if (
                not _persist_in_flight
                and (
                    _last_synced_rate is None
                    or abs(live_rate - _last_synced_rate) >= min_delta
                )
            ):
                _persist_in_flight = True
                should_persist = True
                _last_status = "persisting"
            else:
                _last_status = "up_to_date" if rate_source == "live" else "rate_unavailable"

        if should_persist:
            threading.Thread(
                target=_persist_matches_async,
                args=(matches, live_rate, "visit"),
                name="usd-persist-visit",
                daemon=True,
            ).start()

        return live_prices, now_iso, live_rate, rate_source
    except Exception:
        logger.exception("Live USD catalog price computation failed; falling back to cache/DB")
        with _LOCK:
            _last_status = "error"
        fallback_prices, fallback_updated = ProductService().list_catalog_price_overrides()
        return fallback_prices, fallback_updated, _last_live_rate, "fallback"
    finally:
        with _LOCK:
            ev = _SYNC_EVENT
            _SYNC_EVENT = None
            _in_flight = False
            if ev is not None:
                ev.set()


def _run_check_and_refresh(reason: str) -> None:
    global _in_flight, _last_checked_at, _last_refreshed_at, _last_checked_monotonic
    global _last_live_rate, _last_synced_rate, _last_status, _last_rate_source, _last_prices_snapshot

    try:
        from scripts.sync_prices import (
            fetch_daily_usd_rate,
            load_usd_pricing_map,
            sync_catalog_prices,
        )

        # Run pipelined migrations and warm caches immediately on startup so first visitor hits RAM.
        if reason == "startup":
            try:
                from app.db.client import run_migrations

                run_migrations()
                ProductService().list_catalog_price_overrides()
                ProductService().list_active()
            except Exception:
                logger.debug("Initial startup DB warmup skipped", exc_info=True)

        rate_url = (settings.usd_rate_source_url or "").strip()
        fallback_rate = int(settings.usd_to_toman_rate)
        live_rate, rate_source = fetch_daily_usd_rate(
            source_url=rate_url,
            fallback_rate=fallback_rate,
        )
        now_iso = datetime.now(timezone.utc).isoformat()
        with _LOCK:
            _last_checked_at = now_iso
            _last_live_rate = live_rate
            _last_rate_source = rate_source
        if rate_source == "live":
            record_usd_check(live_rate)

        if rate_source != "live":
            with _LOCK:
                _last_status = "rate_unavailable"
            logger.info("USD auto-check (%s): live rate unavailable, keeping current prices", reason)
            return

        overrides, overrides_updated_at = ProductService().list_catalog_price_overrides()
        if overrides:
            with _LOCK:
                if not _last_prices_snapshot:
                    _last_prices_snapshot = dict(overrides)
                    _last_checked_at = overrides_updated_at or now_iso
                    _last_checked_monotonic = time.monotonic()
        usd_map = load_usd_pricing_map()
        min_delta = max(0, int(settings.usd_auto_refresh_min_delta_toman))

        with _LOCK:
            known_synced = _last_synced_rate

        baseline_rate = (
            known_synced
            if known_synced is not None
            else _infer_baseline_rate(overrides, usd_map, settings.price_markup_percent)
        )

        should_refresh = (
            not overrides
            or baseline_rate is None
            or abs(live_rate - baseline_rate) >= min_delta
        )

        if not should_refresh:
            with _LOCK:
                _last_synced_rate = baseline_rate
                _last_status = "up_to_date"
            logger.info(
                "USD auto-check (%s): live=%s baseline=%s delta<%s (skipping sync)",
                reason,
                live_rate,
                baseline_rate,
                min_delta,
            )
            return

        result = sync_catalog_prices(
            markup_percent=None if settings.price_use_tiered_strategy else settings.price_markup_percent,
            usd_rate_source_url=settings.usd_rate_source_url,
            fallback_usd_rate=fallback_rate,
            usd_price_source_url=settings.usd_price_source_url,
        )
        invalidate_catalog_price_cache()
        refreshed_rate = int(result.get("usd_rate") or live_rate)
        fresh_overrides, fresh_updated_at = ProductService().list_catalog_price_overrides()
        with _LOCK:
            _last_synced_rate = refreshed_rate
            _last_refreshed_at = datetime.now(timezone.utc).isoformat()
            _last_status = "refreshed"
            if fresh_overrides:
                _last_prices_snapshot = dict(fresh_overrides)
                _last_checked_at = fresh_updated_at or _last_refreshed_at
                _last_checked_monotonic = time.monotonic()
        logger.info(
            "USD auto-refresh (%s): updated %s prices at rate=%s",
            reason,
            result.get("total_published"),
            refreshed_rate,
        )
    except Exception:
        with _LOCK:
            _last_status = "error"
        logger.exception("USD auto-refresh (%s) failed", reason)
    finally:
        with _LOCK:
            _in_flight = False


def maybe_trigger_usd_refresh(reason: str = "visit", force: bool = False) -> bool:
    """Spawn a single-flight background USD check without blocking callers."""
    global _in_flight, _last_checked_monotonic
    now = time.monotonic()
    interval = max(1, int(settings.usd_auto_check_interval_seconds))
    with _LOCK:
        if _in_flight:
            return False
        if not force and _last_checked_monotonic > 0 and (now - _last_checked_monotonic) < interval:
            return False
        _in_flight = True
        _last_checked_monotonic = now

    thread = threading.Thread(
        target=_run_check_and_refresh,
        args=(reason,),
        name=f"usd-refresh-{reason}",
        daemon=True,
    )
    thread.start()
    return True


def get_usd_refresh_status() -> dict:
    with _LOCK:
        return {
            "in_flight": _in_flight,
            "last_status": _last_status,
            "last_live_rate": _last_live_rate,
            "last_synced_rate": _last_synced_rate,
            "last_rate_source": _last_rate_source,
            "last_checked_at": _last_checked_at,
            "last_refreshed_at": _last_refreshed_at,
        }


def reset_usd_refresh_state_for_tests() -> None:
    global _SYNC_EVENT, _in_flight, _persist_in_flight, _last_checked_monotonic
    global _last_checked_at, _last_refreshed_at, _last_live_rate, _last_synced_rate
    global _last_rate_source, _last_status, _last_prices_snapshot
    with _LOCK:
        _SYNC_EVENT = None
        _in_flight = False
        _persist_in_flight = False
        _last_checked_monotonic = 0.0
        _last_checked_at = None
        _last_refreshed_at = None
        _last_live_rate = None
        _last_synced_rate = None
        _last_rate_source = "configured"
        _last_status = "idle"
        _last_prices_snapshot = {}
