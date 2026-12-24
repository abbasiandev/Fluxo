from __future__ import annotations

import hashlib
import logging
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.db.client import execute
from app.schemas.schemas import TelemetryErrorIn, TelemetryVitalsIn

logger = logging.getLogger(__name__)

_LOCK = threading.Lock()
_MAX_MEM_ERRORS = 200
_MAX_MEM_VITALS = 500
_MAX_MEM_DAYS = 30
_MAX_HASHES_PER_DAY = 20000

_MEM_ERRORS: dict[str, dict[str, Any]] = {}
_MEM_VITALS: deque[dict[str, Any]] = deque(maxlen=_MAX_MEM_VITALS)
_MEM_DAILY_VISITS: dict[str, dict[str, int]] = {}
_MEM_VISITOR_HASHES: dict[str, set[str]] = {}
_last_prune_mono = 0.0
_last_vitals_trim_mono = 0.0


def _today_utc() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def normalize_route(route: Optional[str]) -> str:
    raw = (route or "/").strip().split("?", 1)[0].split("#", 1)[0]
    if not raw.startswith("/"):
        raw = "/" + raw
    parts = [p for p in raw.split("/") if p]
    if not parts:
        return "/"
    if parts[0] == "products" and len(parts) >= 2:
        return "/products/[slug]"
    if parts[0] == "blog" and len(parts) >= 2:
        return "/blog/[slug]"
    return ("/" + "/".join(parts[:3]))[:120]


def hash_visitor(client_ip: str, user_agent: str, visit_date: str) -> str:
    raw = f"{client_ip or 'unknown'}|{(user_agent or '')[:160]}|{visit_date}".encode("utf-8", "ignore")
    return hashlib.sha256(raw).hexdigest()[:24]


def compute_error_fingerprint(source: str, route: str, message: str) -> str:
    raw = f"{source}|{route}|{(message or '')[:160]}".encode("utf-8", "ignore")
    return hashlib.sha256(raw).hexdigest()[:32]


def _percentile(values: list[int], pct: float) -> Optional[int]:
    if not values:
        return None
    s = sorted(values)
    idx = min(len(s) - 1, max(0, int(round((len(s) - 1) * pct))))
    return int(s[idx])


def _aggregate_vitals(rows: list[dict[str, Any]]) -> dict[str, Any]:
    metrics = ("ttfb_ms", "fcp_ms", "lcp_ms", "dom_interactive_ms", "load_total_ms", "prices_api_ms")

    def summarize(items: list[dict[str, Any]]) -> dict[str, Any]:
        out: dict[str, Any] = {"samples": len(items)}
        for m in metrics:
            vals = [int(x[m]) for x in items if isinstance(x.get(m), (int, float)) and x[m] >= 0]
            out[m] = {
                "avg": int(round(sum(vals) / len(vals))) if vals else None,
                "p90": _percentile(vals, 0.90),
            }
        return out

    mobile_rows = [r for r in rows if r.get("is_mobile")]
    desktop_rows = [r for r in rows if not r.get("is_mobile")]
    by_route: dict[str, list[dict[str, Any]]] = {}
    for r in rows:
        rt = normalize_route(r.get("route"))
        by_route.setdefault(rt, []).append(r)

    route_stats = [
        {"route": rt, **summarize(items)}
        for rt, items in sorted(by_route.items(), key=lambda kv: len(kv[1]), reverse=True)[:15]
    ]

    return {
        "overall": summarize(rows),
        "mobile": summarize(mobile_rows),
        "desktop": summarize(desktop_rows),
        "by_route": route_stats,
    }


def _persist_pageview_bg(visit_date: str, visitor_hash: str) -> None:
    global _last_prune_mono
    try:
        ins = execute(
            "INSERT OR IGNORE INTO daily_visitor_hashes (visit_date, visitor_hash) VALUES (?, ?)",
            [visit_date, visitor_hash],
        )
        # Re-check whether this is a newly seen visitor today
        is_new = 0
        if ins.rows:
            is_new = 1
        else:
            # Turso HTTP execute for INSERT OR IGNORE returns empty rows; check count via CHANGES()
            try:
                chg = execute("SELECT changes()")
                if chg.rows and int(chg.rows[0].values[0] or 0) > 0:
                    is_new = 1
            except Exception:
                is_new = 0

        execute(
            """
            INSERT INTO daily_visits (visit_date, unique_visitors, pageviews)
            VALUES (?, ?, 1)
            ON CONFLICT(visit_date) DO UPDATE
            SET pageviews = pageviews + 1,
                unique_visitors = unique_visitors + ?
            """,
            [visit_date, is_new, is_new],
        )
        # Sync exact unique count from daily_visitor_hashes periodically if needed
        now_m = time.monotonic()
        if (now_m - _last_prune_mono) > 3600:
            _last_prune_mono = now_m
            cutoff = (datetime.now(timezone.utc) - timedelta(days=3)).strftime("%Y-%m-%d")
            execute("DELETE FROM daily_visitor_hashes WHERE visit_date < ?", [cutoff])
            # Reconcile today's unique_visitors count from hashes table
            execute(
                """
                UPDATE daily_visits
                SET unique_visitors = (
                    SELECT COUNT(*) FROM daily_visitor_hashes WHERE daily_visitor_hashes.visit_date = daily_visits.visit_date
                )
                WHERE visit_date = ?
                """,
                [visit_date],
            )
    except Exception:
        logger.debug("Telemetry pageview Turso persist failed", exc_info=True)


def _persist_vitals_bg(record: dict[str, Any]) -> None:
    global _last_vitals_trim_mono
    try:
        execute(
            """
            INSERT INTO telemetry_vitals (
                route, is_mobile, connection_type,
                ttfb_ms, fcp_ms, lcp_ms, dom_interactive_ms, load_total_ms, prices_api_ms
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                record["route"],
                1 if record["is_mobile"] else 0,
                record["connection_type"],
                record["ttfb_ms"],
                record["fcp_ms"],
                record["lcp_ms"],
                record["dom_interactive_ms"],
                record["load_total_ms"],
                record["prices_api_ms"],
            ],
        )
        now_m = time.monotonic()
        if (now_m - _last_vitals_trim_mono) > 1800:
            _last_vitals_trim_mono = now_m
            execute(
                """
                DELETE FROM telemetry_vitals
                WHERE id NOT IN (SELECT id FROM telemetry_vitals ORDER BY id DESC LIMIT 2000)
                """
            )
    except Exception:
        logger.debug("Telemetry vitals Turso persist failed", exc_info=True)


def _persist_error_bg(record: dict[str, Any]) -> None:
    try:
        execute(
            """
            INSERT INTO telemetry_errors (
                fingerprint, source, route, message, stack, device, connection_type,
                count, first_seen_at, last_seen_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), datetime('now'))
            ON CONFLICT(fingerprint) DO UPDATE
            SET count = count + 1,
                last_seen_at = datetime('now'),
                stack = COALESCE(excluded.stack, stack),
                device = COALESCE(excluded.device, device),
                connection_type = COALESCE(excluded.connection_type, connection_type)
            """,
            [
                record["fingerprint"],
                record["source"],
                record["route"],
                record["message"],
                record["stack"],
                record["device"],
                record["connection_type"],
            ],
        )
    except Exception:
        logger.debug("Telemetry error Turso persist failed", exc_info=True)


class TelemetryService:
    def record_pageview(
        self,
        route: str,
        client_ip: str,
        user_agent: str,
        *,
        persist_async: bool = True,
    ) -> None:
        visit_date = _today_utc()
        vhash = hash_visitor(client_ip, user_agent, visit_date)
        with _LOCK:
            day = _MEM_DAILY_VISITS.setdefault(visit_date, {"unique_visitors": 0, "pageviews": 0})
            day["pageviews"] += 1
            seen = _MEM_VISITOR_HASHES.setdefault(visit_date, set())
            if vhash not in seen and len(seen) < _MAX_HASHES_PER_DAY:
                seen.add(vhash)
                day["unique_visitors"] = len(seen)
            # Prune old in-memory days
            if len(_MEM_DAILY_VISITS) > _MAX_MEM_DAYS:
                for old_day in sorted(_MEM_DAILY_VISITS.keys())[:-_MAX_MEM_DAYS]:
                    _MEM_DAILY_VISITS.pop(old_day, None)
                    _MEM_VISITOR_HASHES.pop(old_day, None)

        if persist_async:
            threading.Thread(
                target=_persist_pageview_bg,
                args=(visit_date, vhash),
                name="telemetry-pv",
                daemon=True,
            ).start()

    def record_vitals(self, payload: TelemetryVitalsIn, *, persist_async: bool = True) -> None:
        record = {
            "route": normalize_route(payload.route),
            "is_mobile": bool(payload.is_mobile),
            "connection_type": (payload.connection_type or "")[:32] or None,
            "ttfb_ms": payload.ttfb_ms,
            "fcp_ms": payload.fcp_ms,
            "lcp_ms": payload.lcp_ms,
            "dom_interactive_ms": payload.dom_interactive_ms,
            "load_total_ms": payload.load_total_ms,
            "prices_api_ms": payload.prices_api_ms,
            "created_at": _now_iso(),
        }
        with _LOCK:
            _MEM_VITALS.append(record)

        if persist_async:
            threading.Thread(
                target=_persist_vitals_bg,
                args=(record,),
                name="telemetry-vitals",
                daemon=True,
            ).start()

    def record_error(self, payload: TelemetryErrorIn, *, persist_async: bool = True) -> str:
        route = normalize_route(payload.route)
        message = (payload.message or "Unknown error").strip()[:500]
        fp = compute_error_fingerprint(payload.source, route, message)
        now_s = _now_iso()
        record = {
            "fingerprint": fp,
            "source": payload.source,
            "route": route,
            "message": message,
            "stack": (payload.stack or "").strip()[:1600] or None,
            "device": (payload.device or "").strip()[:120] or None,
            "connection_type": (payload.connection_type or "").strip()[:32] or None,
            "first_seen_at": now_s,
            "last_seen_at": now_s,
        }
        with _LOCK:
            existing = _MEM_ERRORS.get(fp)
            if existing:
                existing["count"] += 1
                existing["last_seen_at"] = now_s
                if record["stack"]:
                    existing["stack"] = record["stack"]
            else:
                if len(_MEM_ERRORS) >= _MAX_MEM_ERRORS:
                    oldest_key = min(_MEM_ERRORS.keys(), key=lambda k: _MEM_ERRORS[k]["last_seen_at"])
                    _MEM_ERRORS.pop(oldest_key, None)
                _MEM_ERRORS[fp] = {**record, "count": 1}

        if persist_async:
            threading.Thread(
                target=_persist_error_bg,
                args=(record,),
                name="telemetry-err",
                daemon=True,
            ).start()
        return fp

    def get_admin_summary(self, days: int = 14) -> dict[str, Any]:
        safe_days = max(1, min(int(days), 30))
        cutoff = (datetime.now(timezone.utc) - timedelta(days=safe_days - 1)).strftime("%Y-%m-%d")
        today = _today_utc()
        try:
            visits_rs = execute(
                """
                SELECT visit_date, unique_visitors, pageviews
                FROM daily_visits
                WHERE visit_date >= ?
                ORDER BY visit_date DESC
                LIMIT ?
                """,
                [cutoff, safe_days],
            )
            daily_visits = [
                {
                    "date": str(r.values[0]),
                    "unique_visitors": int(r.values[1] or 0),
                    "pageviews": int(r.values[2] or 0),
                }
                for r in visits_rs.rows
            ]

            errors_rs = execute(
                """
                SELECT fingerprint, source, route, message, stack, device, connection_type,
                       count, first_seen_at, last_seen_at
                FROM telemetry_errors
                ORDER BY last_seen_at DESC, count DESC
                LIMIT 50
                """
            )
            errors = [
                {
                    "fingerprint": r.values[0],
                    "source": r.values[1],
                    "route": r.values[2],
                    "message": r.values[3],
                    "stack": r.values[4],
                    "device": r.values[5],
                    "connection_type": r.values[6],
                    "count": int(r.values[7] or 1),
                    "first_seen_at": str(r.values[8]),
                    "last_seen_at": str(r.values[9]),
                }
                for r in errors_rs.rows
            ]

            vitals_rs = execute(
                """
                SELECT route, is_mobile, connection_type,
                       ttfb_ms, fcp_ms, lcp_ms, dom_interactive_ms, load_total_ms, prices_api_ms
                FROM telemetry_vitals
                ORDER BY id DESC
                LIMIT 500
                """
            )
            vitals_rows = [
                {
                    "route": r.values[0],
                    "is_mobile": bool(r.values[1]),
                    "connection_type": r.values[2],
                    "ttfb_ms": r.values[3],
                    "fcp_ms": r.values[4],
                    "lcp_ms": r.values[5],
                    "dom_interactive_ms": r.values[6],
                    "load_total_ms": r.values[7],
                    "prices_api_ms": r.values[8],
                }
                for r in vitals_rs.rows
            ]
            source = "turso"
        except Exception:
            logger.warning("Telemetry Turso read failed; falling back to memory ring buffers", exc_info=True)
            with _LOCK:
                daily_visits = [
                    {
                        "date": d,
                        "unique_visitors": v["unique_visitors"],
                        "pageviews": v["pageviews"],
                    }
                    for d, v in sorted(_MEM_DAILY_VISITS.items(), reverse=True)[:safe_days]
                ]
                errors = sorted(
                    [dict(e) for e in _MEM_ERRORS.values()],
                    key=lambda x: x["last_seen_at"],
                    reverse=True,
                )[:50]
                vitals_rows = list(_MEM_VITALS)
            source = "memory_fallback"

        today_row = next((d for d in daily_visits if d["date"] == today), None)
        if today_row is None:
            with _LOCK:
                mem_today = _MEM_DAILY_VISITS.get(today)
            today_row = {
                "date": today,
                "unique_visitors": mem_today["unique_visitors"] if mem_today else 0,
                "pageviews": mem_today["pageviews"] if mem_today else 0,
            }

        return {
            "source": source,
            "today": today_row,
            "daily_visits": daily_visits,
            "total_error_groups": len(errors),
            "total_error_events": sum(int(e.get("count") or 1) for e in errors),
            "errors": errors,
            "vitals": _aggregate_vitals(vitals_rows),
        }

    def clear_errors(self) -> int:
        with _LOCK:
            mem_cleared = len(_MEM_ERRORS)
            _MEM_ERRORS.clear()
        try:
            execute("DELETE FROM telemetry_errors")
        except Exception:
            logger.warning("Failed to clear telemetry_errors in Turso", exc_info=True)
        return mem_cleared


def reset_telemetry_memory_for_tests() -> None:
    with _LOCK:
        _MEM_ERRORS.clear()
        _MEM_VITALS.clear()
        _MEM_DAILY_VISITS.clear()
        _MEM_VISITOR_HASHES.clear()
