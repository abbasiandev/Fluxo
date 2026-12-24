import threading
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials

from app.core.deps import bearer, get_current_user_id
from app.core.security import decode_access_token
from app.schemas.schemas import TicketCreate, TicketOut, TicketReplyIn
from app.services.ticket import TicketService
from app.services.user import UserService

router = APIRouter(prefix="/tickets", tags=["tickets"])

_RATE_LIMIT_WINDOW_SECONDS = 600
_RATE_LIMIT_MAX_REQUESTS = 15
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
                detail="تعداد تیکت‌های ارسالی زیاد است؛ لطفاً چند دقیقه دیگر تلاش کنید.",
            )
        bucket.append(now)


def _optional_user_phone(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    session_token: Optional[str] = Cookie(default=None, alias="fluxo_session"),
) -> Optional[str]:
    token = credentials.credentials if credentials else session_token
    if not token:
        return None
    telegram_id = decode_access_token(token)
    if telegram_id is None:
        return None
    user = UserService().get_by_identifier(telegram_id)
    if not user or not user.phone_number:
        return None
    return user.phone_number


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def create_ticket(
    body: TicketCreate,
    request: Request,
    authed_phone: Optional[str] = Depends(_optional_user_phone),
):
    client_ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else "unknown")
    _check_rate_limit(client_ip)
    try:
        return TicketService().create(body, phone_override=authed_phone)
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err))


@router.get("/mine", response_model=list[TicketOut])
def list_my_tickets(telegram_id: int = Depends(get_current_user_id)):
    return TicketService().list_for_telegram_id(telegram_id)


@router.get("/track", response_model=TicketOut)
def track_ticket(
    code: str = Query(..., min_length=4, max_length=32),
    phone: str = Query(..., min_length=10, max_length=40),
):
    ticket = TicketService().track(code, phone)
    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="تیکتی با این کد و شماره موبایل یافت نشد.",
        )
    return ticket


@router.post("/{ticket_code}/reply", response_model=TicketOut)
def reply_to_ticket(
    ticket_code: str,
    body: TicketReplyIn,
    telegram_id: int = Depends(get_current_user_id),
):
    updated = TicketService().reply_as_customer(ticket_code, telegram_id, body.message)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="تیکت یافت نشد یا متعلق به حساب شما نیست.",
        )
    return updated
