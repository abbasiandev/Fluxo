import threading
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.core.deps import get_current_user_id
from app.schemas.schemas import InquiryCreate, InquiryOut
from app.services.inquiry import InquiryService
from app.services.user import UserService

router = APIRouter(prefix="/inquiries", tags=["inquiries"])

_RATE_LIMIT_WINDOW_SECONDS = 600
_RATE_LIMIT_MAX_REQUESTS = 25
_RATE_LIMIT_LOCK = threading.Lock()
_submission_times: dict[str, deque[float]] = defaultdict(deque)


def _check_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    with _RATE_LIMIT_LOCK:
        bucket = _submission_times[client_ip]
        cutoff = now - _RATE_LIMIT_WINDOW_SECONDS
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= _RATE_LIMIT_MAX_REQUESTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="تعداد درخواست‌های شما زیاد است؛ لطفاً چند دقیقه دیگر تلاش کنید.",
            )
        bucket.append(now)


@router.post("", response_model=InquiryOut, status_code=status.HTTP_201_CREATED)
def create_inquiry(body: InquiryCreate, request: Request):
    client_ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else "unknown")
    _check_rate_limit(client_ip)
    return InquiryService().create(body)


@router.get("/track", response_model=InquiryOut)
def track_inquiry(
    code: str = Query(..., min_length=4, max_length=32),
    phone: Optional[str] = Query(default=None, max_length=40),
):
    record = InquiryService().track(code, phone)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="سفارشی با این کد پیگیری و شماره یافت نشد",
        )
    return record


@router.get("/mine", response_model=list[InquiryOut])
def list_my_inquiries(telegram_id: int = Depends(get_current_user_id)):
    user = UserService().get_by_telegram_id(telegram_id)
    if not user or not user.phone_number:
        return []
    return InquiryService().list_for_phone(user.phone_number)
