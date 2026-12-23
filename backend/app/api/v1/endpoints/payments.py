import threading
import time
from collections import defaultdict, deque
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse

from app.core.config import settings
from app.schemas.schemas import (
    CouponValidateIn,
    CouponValidateOut,
    PaymentConfigOut,
    PaymentRequestIn,
    PaymentRequestOut,
)
from app.services.coupon import CouponService
from app.services.payment import ZarinpalService

router = APIRouter(prefix="/payments", tags=["payments"])

_RATE_LIMIT_WINDOW_SECONDS = 600
_RATE_LIMIT_MAX_REQUESTS = 15
_RATE_LIMIT_LOCK = threading.Lock()
_request_times: dict[str, deque[float]] = defaultdict(deque)


def _check_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    with _RATE_LIMIT_LOCK:
        bucket = _request_times[client_ip]
        cutoff = now - _RATE_LIMIT_WINDOW_SECONDS
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= _RATE_LIMIT_MAX_REQUESTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="تعداد تلاش‌های پرداخت زیاد است؛ لطفاً چند دقیقه دیگر تلاش کنید.",
            )
        bucket.append(now)


@router.get("/config", response_model=PaymentConfigOut)
def payment_config(response: Response):
    response.headers["Cache-Control"] = "public, max-age=300"
    return PaymentConfigOut(
        online_payment_enabled=ZarinpalService().is_enabled(),
        provider="zarinpal",
        sandbox=bool(settings.zarinpal_sandbox),
    )


@router.post("/coupons/validate", response_model=CouponValidateOut)
def validate_coupon(body: CouponValidateIn):
    return CouponService().validate(body.code, body.amount_toman)


@router.post("/request", response_model=PaymentRequestOut)
def request_payment(body: PaymentRequestIn, request: Request):
    client_ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else "unknown")
    _check_rate_limit(client_ip)
    return ZarinpalService().request_payment(body)


@router.get("/callback")
def payment_callback(
    request: Request,
    Authority: str = Query(default=""),
    Status: str = Query(default=""),
):
    authority = Authority or request.query_params.get("authority", "")
    gateway_status = Status or request.query_params.get("status", "NOK")
    result = ZarinpalService().verify_callback(authority, gateway_status)
    base_url = f"{settings.frontend_url.rstrip('/')}/payment-result/"
    if result.get("ok"):
        qs = urlencode(
            {
                "status": "success",
                "code": result.get("code", ""),
                "ref": result.get("ref_id", ""),
            }
        )
    else:
        qs = urlencode(
            {
                "status": "failed",
                "code": result.get("code", ""),
                "reason": result.get("reason", "failed"),
            }
        )
    return RedirectResponse(url=f"{base_url}?{qs}", status_code=status.HTTP_302_FOUND)
