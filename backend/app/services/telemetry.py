from __future__ import annotations

import hashlib
import json
import logging
import re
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
_MAX_MEM_TRACES = 300
_MAX_MEM_DAYS = 30
_MAX_HASHES_PER_DAY = 20000

_MEM_ERRORS: dict[str, dict[str, Any]] = {}
_MEM_TRACES: deque[dict[str, Any]] = deque(maxlen=_MAX_MEM_TRACES)
_MEM_DAILY_VISITS: dict[str, dict[str, int]] = {}
_MEM_VISITOR_HASHES: dict[str, set[str]] = {}
_last_prune_mono = 0.0
_last_traces_trim_mono = 0.0

_DYNAMIC_CODE_RE = re.compile(r"^(?:FLX|TKT)-[A-Z0-9]{4,}$", re.IGNORECASE)
_DIGITS_RE = re.compile(r"^\d+$")

_UX_FIELDS = ("inp_ms", "cls_milli", "route_ms")
_WATERFALL_METRICS = (
    *_UX_FIELDS,
    "redirect_ms",
    "sw_ms",
    "dns_ms",
    "tcp_ms",
    "tls_ms",
    "server_wait_ms",
    "download_ms",
    "dom_parse_ms",
    "ttfb_ms",
    "fcp_ms",
    "lcp_ms",
    "dom_interactive_ms",
    "load_total_ms",
    "prices_api_ms",
)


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
    if parts[0] == "api" and len(parts) >= 2:
        cleaned = []
        for seg in parts[:5]:
            if _DYNAMIC_CODE_RE.match(seg):
                cleaned.append("{code}")
            elif _DIGITS_RE.match(seg):
                cleaned.append("{id}")
            else:
                cleaned.append(seg)
        return ("/" + "/".join(cleaned))[:140]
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
    def summarize(items: list[dict[str, Any]]) -> dict[str, Any]:
        out: dict[str, Any] = {"samples": len(items)}
        for m in _WATERFALL_METRICS:
            vals = [int(x[m]) for x in items if isinstance(x.get(m), (int, float)) and x[m] >= 0]
            out[m] = {
                "samples": len(vals),
                "p75": _percentile(vals, 0.75),
                "avg": int(round(sum(vals) / len(vals))) if vals else None,
                "p90": _percentile(vals, 0.90),
            }
        # Combined TCP + TLS helper for compact UI columns
        net_vals = []
        for x in items:
            tcp = x.get("tcp_ms")
            tls = x.get("tls_ms")
            if isinstance(tcp, (int, float)) or isinstance(tls, (int, float)):
                net_vals.append(int((tcp or 0) + (tls or 0)))
        out["tcp_tls_ms"] = {
            "avg": int(round(sum(net_vals) / len(net_vals))) if net_vals else None,
            "p90": _percentile(net_vals, 0.90),
        }
        return out

    mobile_rows = [r for r in rows if r.get("is_mobile")]
    desktop_rows = [r for r in rows if not r.get("is_mobile")]
    by_route: dict[str, list[dict[str, Any]]] = {}
    for r in rows:
        rt = normalize_route(r.get("route"))
        by_route.setdefault(rt, []).append(r)

    route_stats = [
        {"route": rt, **summarize(items),
         "mobile": summarize([x for x in items if x.get("is_mobile")]),
         "desktop": summarize([x for x in items if not x.get("is_mobile")])}
        for rt, items in sorted(by_route.items(), key=lambda kv: len(kv[1]), reverse=True)[:15]
    ]

    return {
        "overall": summarize(rows),
        "mobile": summarize(mobile_rows),
        "desktop": summarize(desktop_rows),
        "by_route": route_stats,
    }


def _aggregate_slow_resources(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, dict[str, Any]] = {}
    for r in rows:
        resources = r.get("slow_resources") or []
        if not isinstance(resources, list):
            continue
        for item in resources:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or "").strip()[:180]
            dur = item.get("duration_ms")
            if not name or not isinstance(dur, (int, float)) or dur < 0:
                continue
            g = grouped.setdefault(
                name,
                {
                    "name": name,
                    "initiator": item.get("initiator") or "other",
                    "durations": [],
                    "waits": [],
                    "sizes": [],
                },
            )
            g["durations"].append(int(dur))
            if isinstance(item.get("wait_ms"), (int, float)) and item["wait_ms"] >= 0:
                g["waits"].append(int(item["wait_ms"]))
            if isinstance(item.get("size_kb"), (int, float)) and item["size_kb"] >= 0:
                g["sizes"].append(int(item["size_kb"]))

    summary = []
    for g in grouped.values():
        durs = g["durations"]
        waits = g["waits"]
        sizes = g["sizes"]
        summary.append(
            {
                "name": g["name"],
                "initiator": g["initiator"],
                "count": len(durs),
                "avg_ms": int(round(sum(durs) / len(durs))),
                "p90_ms": _percentile(durs, 0.90),
                "max_ms": max(durs),
                "avg_wait_ms": int(round(sum(waits) / len(waits))) if waits else None,
                "avg_kb": int(round(sum(sizes) / len(sizes))) if sizes else None,
            }
        )
    summary.sort(key=lambda x: (x["avg_ms"], x["max_ms"]), reverse=True)
    return summary[:15]


def _build_diagnosis(vitals: dict[str, Any], top_resources: list[dict[str, Any]], errors: list[dict[str, Any]]) -> list[str]:
    overall = vitals.get("overall") or {}
    if not overall.get("samples"):
        return ["هنوز نمونه تفصیلی سرعت ثبت نشده است؛ پس از باز کردن سایت روی گوشی یا دسکتاپ، تحلیل خودکار اینجا نمایش داده می‌شود."]

    findings: list[str] = []
    ttfb_avg = (overall.get("ttfb_ms") or {}).get("avg") or 0
    srv_avg = (overall.get("server_wait_ms") or {}).get("avg") or 0
    dns_avg = (overall.get("dns_ms") or {}).get("avg") or 0
    net_avg = (overall.get("tcp_tls_ms") or {}).get("avg") or 0
    redir_avg = (overall.get("redirect_ms") or {}).get("avg") or 0
    sw_avg = (overall.get("sw_ms") or {}).get("avg") or 0
    dl_avg = (overall.get("download_ms") or {}).get("avg") or 0
    lcp_avg = (overall.get("lcp_ms") or {}).get("avg") or 0
    load_avg = (overall.get("load_total_ms") or {}).get("avg") or 0

    phases = [
        ("انتظار سرور / آروان (Server Wait)", srv_avg),
        ("اتصال شبکه TCP + TLS", net_avg),
        ("جست‌وجوی DNS اینترنت کاربر", dns_avg),
        ("ریدایرکت (301/308)", redir_avg),
        ("راه‌اندازی Service Worker", sw_avg),
        ("دانلود بدنه HTML", dl_avg),
    ]
    dom_name, dom_val = max(phases, key=lambda p: p[1])
    if dom_val > 0:
        findings.append(f"بیشترین سهم تأخیر تا اولین بایت مربوط به «{dom_name}» با میانگین {dom_val:,} ms است.")
    elif ttfb_avg > 1500:
        findings.append(f"میانگین TTFB بالاست ({ttfb_avg:,} ms)؛ احتمالاً کش HTML آروان‌کلاد روی BYPASS است یا مسیر اینترنت کاربر به لبه آروان کند بوده.")

    if redir_avg >= 200:
        findings.append(f"ریدایرکت اضافی ({redir_avg:,} ms میانگین) دیده شد — بررسی آدرس بدون اسلش یا www→apex توصیه می‌شود.")
    if lcp_avg and ttfb_avg and (lcp_avg - ttfb_avg) > 1200:
        findings.append(f"فاصله FCP/LCP تا TTFB حدود {lcp_avg - ttfb_avg:,} ms است (کندی دانلود CSS/فونت یا رندر فرانت‌اند).")
    if load_avg and lcp_avg and (load_avg - lcp_avg) > 2500:
        findings.append(f"پایان Load حدود {load_avg - lcp_avg:,} ms بعد از LCP تمام شده — معمولاً به‌خاطر منبع خارجی کند (مثل لوگوی enamad.ir) یا فایل سنگین.")
    if top_resources:
        slowest = top_resources[0]
        findings.append(
            f"کندترین فایل/درخواست مشاهده‌شده: «{slowest['name']}» (میانگین {slowest['avg_ms']:,} ms، حداکثر {slowest['max_ms']:,} ms در {slowest['count']} نمونه)."
        )
    slow_api_errs = [e for e in errors if e.get("source") in ("frontend_api", "frontend_slow_api")]
    if slow_api_errs:
        top_api = slow_api_errs[0]
        findings.append(f"کندی/خطای API ثبت‌شده روی «{top_api['route']}»: {top_api['message']}")
    return findings


def _persist_pageview_bg(visit_date: str, visitor_hash: str) -> None:
    global _last_prune_mono
    try:
        ins = execute(
            "INSERT OR IGNORE INTO daily_visitor_hashes (visit_date, visitor_hash) VALUES (?, ?)",
            [visit_date, visitor_hash],
        )
        is_new = 0
        if ins.rows:
            is_new = 1
        else:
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
        now_m = time.monotonic()
        if (now_m - _last_prune_mono) > 3600:
            _last_prune_mono = now_m
            cutoff = (datetime.now(timezone.utc) - timedelta(days=3)).strftime("%Y-%m-%d")
            execute("DELETE FROM daily_visitor_hashes WHERE visit_date < ?", [cutoff])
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


def _persist_trace_bg(record: dict[str, Any]) -> None:
    global _last_traces_trim_mono
    try:
        # Keep existing trace rows readable without a database migration.
        extra = {key: record[key] for key in _UX_FIELDS if record.get(key) is not None}
        resources = record.get("slow_resources") or []
        res_json = json.dumps({"resources": resources, **extra} if extra else resources, ensure_ascii=False)
        execute(
            """
            INSERT INTO telemetry_traces (
                route, is_mobile, device, connection_type, protocol, nav_type,
                rtt_ms, downlink_mbps, transfer_kb,
                redirect_ms, sw_ms, dns_ms, tcp_ms, tls_ms, server_wait_ms, download_ms, dom_parse_ms,
                ttfb_ms, fcp_ms, lcp_ms, dom_interactive_ms, load_total_ms, prices_api_ms,
                slow_resources_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                record["route"],
                1 if record["is_mobile"] else 0,
                record["device"],
                record["connection_type"],
                record["protocol"],
                record["nav_type"],
                record["rtt_ms"],
                record["downlink_mbps"],
                record["transfer_kb"],
                record["redirect_ms"],
                record["sw_ms"],
                record["dns_ms"],
                record["tcp_ms"],
                record["tls_ms"],
                record["server_wait_ms"],
                record["download_ms"],
                record["dom_parse_ms"],
                record["ttfb_ms"],
                record["fcp_ms"],
                record["lcp_ms"],
                record["dom_interactive_ms"],
                record["load_total_ms"],
                record["prices_api_ms"],
                res_json,
            ],
        )
        now_m = time.monotonic()
        if (now_m - _last_traces_trim_mono) > 1800:
            _last_traces_trim_mono = now_m
            execute(
                """
                DELETE FROM telemetry_traces
                WHERE id NOT IN (SELECT id FROM telemetry_traces ORDER BY id DESC LIMIT 1500)
                """
            )
    except Exception:
        logger.debug("Telemetry trace Turso persist failed", exc_info=True)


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
        slow_res = [r.model_dump() for r in (payload.slow_resources or [])][:8]
        record = {
            "route": normalize_route(payload.route),
            "is_mobile": bool(payload.is_mobile),
            "device": (payload.device or "")[:120] or None,
            "connection_type": (payload.connection_type or "")[:32] or None,
            "protocol": (payload.protocol or "")[:24] or None,
            "nav_type": (payload.nav_type or "")[:24] or None,
            "rtt_ms": payload.rtt_ms,
            "downlink_mbps": payload.downlink_mbps,
            "transfer_kb": payload.transfer_kb,
            "redirect_ms": payload.redirect_ms,
            "sw_ms": payload.sw_ms,
            "dns_ms": payload.dns_ms,
            "tcp_ms": payload.tcp_ms,
            "tls_ms": payload.tls_ms,
            "server_wait_ms": payload.server_wait_ms,
            "download_ms": payload.download_ms,
            "dom_parse_ms": payload.dom_parse_ms,
            "ttfb_ms": payload.ttfb_ms,
            "fcp_ms": payload.fcp_ms,
            "lcp_ms": payload.lcp_ms,
            **{key: getattr(payload, key) for key in _UX_FIELDS},
            "dom_interactive_ms": payload.dom_interactive_ms,
            "load_total_ms": payload.load_total_ms,
            "prices_api_ms": payload.prices_api_ms,
            "slow_resources": slow_res,
            "created_at": _now_iso(),
        }
        with _LOCK:
            _MEM_TRACES.append(record)

        if persist_async:
            threading.Thread(
                target=_persist_trace_bg,
                args=(record,),
                name="telemetry-trace",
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

            traces_rs = execute(
                """
                SELECT route, is_mobile, device, connection_type, protocol, nav_type,
                       rtt_ms, downlink_mbps, transfer_kb,
                       redirect_ms, sw_ms, dns_ms, tcp_ms, tls_ms, server_wait_ms, download_ms, dom_parse_ms,
                       ttfb_ms, fcp_ms, lcp_ms, dom_interactive_ms, load_total_ms, prices_api_ms,
                       slow_resources_json, created_at
                FROM telemetry_traces
                ORDER BY id DESC
                LIMIT 300
                """
            )
            trace_rows: list[dict[str, Any]] = []
            for r in traces_rs.rows:
                v = r.values
                try:
                    slow_res = json.loads(v[23]) if v[23] else []
                except Exception:
                    slow_res = []
                extra = slow_res if isinstance(slow_res, dict) else {}
                if extra:
                    slow_res = extra.get("resources", [])
                trace_rows.append(
                    {
                        **{key: extra.get(key) for key in _UX_FIELDS},
                        "route": v[0],
                        "is_mobile": bool(v[1]),
                        "device": v[2],
                        "connection_type": v[3],
                        "protocol": v[4],
                        "nav_type": v[5],
                        "rtt_ms": v[6],
                        "downlink_mbps": v[7],
                        "transfer_kb": v[8],
                        "redirect_ms": v[9],
                        "sw_ms": v[10],
                        "dns_ms": v[11],
                        "tcp_ms": v[12],
                        "tls_ms": v[13],
                        "server_wait_ms": v[14],
                        "download_ms": v[15],
                        "dom_parse_ms": v[16],
                        "ttfb_ms": v[17],
                        "fcp_ms": v[18],
                        "lcp_ms": v[19],
                        "dom_interactive_ms": v[20],
                        "load_total_ms": v[21],
                        "prices_api_ms": v[22],
                        "slow_resources": slow_res if isinstance(slow_res, list) else [],
                        "created_at": str(v[24]),
                    }
                )

            if not trace_rows:
                vitals_rs = execute(
                    """
                    SELECT route, is_mobile, connection_type,
                           ttfb_ms, fcp_ms, lcp_ms, dom_interactive_ms, load_total_ms, prices_api_ms, created_at
                    FROM telemetry_vitals
                    ORDER BY id DESC
                    LIMIT 200
                    """
                )
                for r in vitals_rs.rows:
                    v = r.values
                    trace_rows.append(
                        {
                            "route": v[0],
                            "is_mobile": bool(v[1]),
                            "device": None,
                            "connection_type": v[2],
                            "protocol": None,
                            "nav_type": None,
                            "rtt_ms": None,
                            "downlink_mbps": None,
                            "transfer_kb": None,
                            "redirect_ms": None,
                            "sw_ms": None,
                            "dns_ms": None,
                            "tcp_ms": None,
                            "tls_ms": None,
                            "server_wait_ms": None,
                            "download_ms": None,
                            "dom_parse_ms": None,
                            "ttfb_ms": v[3],
                            "fcp_ms": v[4],
                            "lcp_ms": v[5],
                            "dom_interactive_ms": v[6],
                            "load_total_ms": v[7],
                            "prices_api_ms": v[8],
                            "slow_resources": [],
                            "created_at": str(v[9]),
                        }
                    )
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
                trace_rows = list(reversed(_MEM_TRACES))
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

        vitals_agg = _aggregate_vitals(trace_rows)
        top_resources = _aggregate_slow_resources(trace_rows)
        diagnosis = _build_diagnosis(vitals_agg, top_resources, errors)

        return {
            "source": source,
            "today": today_row,
            "daily_visits": daily_visits,
            "total_error_groups": len(errors),
            "total_error_events": sum(int(e.get("count") or 1) for e in errors),
            "errors": errors,
            "vitals": vitals_agg,
            "top_slow_resources": top_resources,
            "recent_traces": trace_rows[:20],
            "diagnosis": diagnosis,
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
        _MEM_TRACES.clear()
        _MEM_DAILY_VISITS.clear()
        _MEM_VISITOR_HASHES.clear()
