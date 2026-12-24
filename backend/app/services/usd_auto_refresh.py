from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings
from app.core.metrics import record_usd_check
from app.services.product import ProductService, invalidate_catalog_price_cache

logger = logging.getLogger(__name__)

_LOCK = threading.Lock()
_in_flight = False
_last_checked_monotonic = 0.0
_last_checked_at: Optional[str] = None
_last_refreshed_at: Optional[str] = None
_last_live_rate: Optional[int] = None
_last_synced_rate: Optional[int] = None
_last_status = "idle"


def _infer_baseline_rate(
    overrides: dict[str, float],
    usd_map: dict[str, float],
    markup_percent: float,
) -> Optional[int]:
    if not overrides or not usd_map:
        return None
    for slug in ("chatgpt-plus", "gemini-advanced", "cursor-pro", "spotify-premium"):
        price = overrides.get(slug)
        usd_base = usd_map.get(slug)
        if price and usd_base and usd_base > 0:
            divisor = usd_base * (1.0 + markup_percent / 100.0)
            if divisor > 0:
                return int(round(price / divisor))
    return None


def _run_check_and_refresh(reason: str) -> None:
    global _in_flight, _last_checked_at, _last_refreshed_at
    global _last_live_rate, _last_synced_rate, _last_status

    try:
        from scripts.sync_prices import (
            fetch_daily_usd_rate,
            load_usd_pricing_map,
            sync_catalog_prices,
        )

        # Run pipelined migrations and warm dynamic caches immediately on startup so the first visitor hits RAM.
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
        if rate_source == "live":
            record_usd_check(live_rate)

        if rate_source != "live":
            with _LOCK:
                _last_status = "rate_unavailable"
            logger.info("USD auto-check (%s): live rate unavailable, keeping current prices", reason)
            return

        overrides, _ = ProductService().list_catalog_price_overrides()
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
            source_url=settings.price_source_url,
            paths=[p.strip() for p in settings.price_source_paths.split(",") if p.strip()] or ["/"],
            minimum_score=settings.price_sync_min_score,
            minimum_matches=settings.price_sync_min_matches,
            markup_percent=settings.price_markup_percent,
            usd_rate_source_url=settings.usd_rate_source_url,
            fallback_usd_rate=fallback_rate,
            mode=settings.price_sync_mode,
            usd_price_source_url=settings.usd_price_source_url,
        )
        invalidate_catalog_price_cache()
        refreshed_rate = int(result.get("usd_rate") or live_rate)
        with _LOCK:
            _last_synced_rate = refreshed_rate
            _last_refreshed_at = datetime.now(timezone.utc).isoformat()
            _last_status = "refreshed"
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
            "last_checked_at": _last_checked_at,
            "last_refreshed_at": _last_refreshed_at,
        }


def reset_usd_refresh_state_for_tests() -> None:
    global _in_flight, _last_checked_monotonic, _last_checked_at
    global _last_refreshed_at, _last_live_rate, _last_synced_rate, _last_status
    with _LOCK:
        _in_flight = False
        _last_checked_monotonic = 0.0
        _last_checked_at = None
        _last_refreshed_at = None
        _last_live_rate = None
        _last_synced_rate = None
        _last_status = "idle"
