from __future__ import annotations

import re
import time
from typing import Callable

from fastapi import Request, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest

HTTP_REQUESTS_TOTAL = Counter(
    "fluxo_http_requests_total",
    "Total HTTP requests handled by Fluxo API",
    ["method", "path", "status_class"],
)
HTTP_REQUEST_DURATION = Histogram(
    "fluxo_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
)
HTTP_IN_FLIGHT = Gauge(
    "fluxo_http_in_flight_requests",
    "In-flight HTTP requests currently being processed",
)
UNHANDLED_EXCEPTIONS = Counter(
    "fluxo_unhandled_exceptions_total",
    "Unhandled backend exceptions",
    ["path", "exc_type"],
)
USD_LIVE_RATE = Gauge(
    "fluxo_usd_live_rate_toman",
    "Latest observed USD/USDT exchange rate in Toman",
)
USD_LAST_CHECK_TS = Gauge(
    "fluxo_usd_last_check_timestamp_seconds",
    "Unix timestamp of the latest USD/USDT rate check",
)
PAYMENTS_TOTAL = Counter(
    "fluxo_payments_total",
    "Payment lifecycle events",
    ["stage"],
)
OTP_EVENTS_TOTAL = Counter(
    "fluxo_otp_events_total",
    "OTP verification lifecycle events",
    ["outcome"],
)

# Pre-initialize known low-cardinality label series so Grafana graphs render cleanly from boot.
for _stage in ("requested", "paid", "cancelled", "failed"):
    PAYMENTS_TOTAL.labels(stage=_stage)
for _outcome in ("sent", "verified", "failed"):
    OTP_EVENTS_TOTAL.labels(outcome=_outcome)

_PATH_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"^/api/v1/products/\d+$"), "/api/v1/products/{id}"),
    (re.compile(r"^/api/v1/orders/\d+$"), "/api/v1/orders/{id}"),
    (re.compile(r"^/api/v1/reviews/[^/]+$"), "/api/v1/reviews/{slug}"),
    (re.compile(r"^/api/v1/admin/products/\d+$"), "/api/v1/admin/products/{id}"),
    (re.compile(r"^/api/v1/admin/inquiries/[^/]+$"), "/api/v1/admin/inquiries/{code}"),
    (re.compile(r"^/api/v1/admin/reviews/\d+$"), "/api/v1/admin/reviews/{id}"),
    (re.compile(r"^/api/v1/admin/coupons/[^/]+$"), "/api/v1/admin/coupons/{code}"),
]
_KNOWN_EXACT_PREFIXES = (
    "/",
    "/health",
    "/metrics",
    "/webhook",
    "/api/v1/products/catalog-prices",
    "/api/v1/products/categories",
    "/api/v1/products",
    "/api/v1/orders",
    "/api/v1/users/me",
    "/api/v1/auth/send-otp",
    "/api/v1/auth/verify-otp",
    "/api/v1/auth/telegram",
    "/api/v1/auth/telegram-widget",
    "/api/v1/auth/logout",
    "/api/v1/inquiries/track",
    "/api/v1/inquiries/mine",
    "/api/v1/inquiries",
    "/api/v1/payments/config",
    "/api/v1/payments/coupons/validate",
    "/api/v1/payments/request",
    "/api/v1/payments/callback",
    "/api/v1/reviews",
    "/api/v1/admin/panel",
    "/api/v1/admin/products",
    "/api/v1/admin/prices/sync",
    "/api/v1/admin/inquiries",
    "/api/v1/admin/reviews",
    "/api/v1/admin/coupons",
    "/api/v1/admin/renewals/dispatch",
    "/api/v1/admin/renewals",
)


def normalize_metric_path(raw_path: str) -> str:
    clean = (raw_path or "/").split("?", 1)[0]
    if clean != "/" and clean.endswith("/"):
        clean = clean.rstrip("/")
    for pattern, template in _PATH_RULES:
        if pattern.fullmatch(clean):
            return template
    if clean in _KNOWN_EXACT_PREFIXES:
        return clean
    if clean.startswith("/api/v1/"):
        return "/api/v1/other"
    return "/other"


def record_usd_check(rate_toman: int) -> None:
    if rate_toman and rate_toman > 0:
        USD_LIVE_RATE.set(float(rate_toman))
        USD_LAST_CHECK_TS.set(time.time())


def record_payment_event(stage: str) -> None:
    if stage in ("requested", "paid", "cancelled", "failed"):
        PAYMENTS_TOTAL.labels(stage=stage).inc()


def record_otp_event(outcome: str) -> None:
    if outcome in ("sent", "verified", "failed"):
        OTP_EVENTS_TOTAL.labels(outcome=outcome).inc()


def render_metrics() -> tuple[bytes, str]:
    return generate_latest(), CONTENT_TYPE_LATEST


async def metrics_middleware(request: Request, call_next: Callable) -> Response:
    raw_path = request.url.path
    if raw_path == "/metrics":
        return await call_next(request)

    method = request.method.upper()
    norm_path = normalize_metric_path(raw_path)
    started = time.perf_counter()
    HTTP_IN_FLIGHT.inc()
    try:
        response = await call_next(request)
    except Exception as exc:
        elapsed = time.perf_counter() - started
        HTTP_REQUEST_DURATION.labels(method=method, path=norm_path).observe(elapsed)
        HTTP_REQUESTS_TOTAL.labels(method=method, path=norm_path, status_class="5xx").inc()
        UNHANDLED_EXCEPTIONS.labels(path=norm_path, exc_type=type(exc).__name__).inc()
        raise
    else:
        elapsed = time.perf_counter() - started
        status_class = f"{response.status_code // 100}xx"
        HTTP_REQUEST_DURATION.labels(method=method, path=norm_path).observe(elapsed)
        HTTP_REQUESTS_TOTAL.labels(method=method, path=norm_path, status_class=status_class).inc()
        return response
    finally:
        HTTP_IN_FLIGHT.dec()
