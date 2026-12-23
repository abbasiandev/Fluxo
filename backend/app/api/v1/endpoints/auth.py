from fastapi import APIRouter, HTTPException, Request, Response, status

from app.core.security import create_access_token, verify_telegram_init_data, verify_telegram_widget_auth
from app.schemas.schemas import (
    OtpSentOut,
    SendOtpIn,
    TelegramAuthIn,
    TelegramWidgetAuthIn,
    TokenOut,
    VerifyOtpIn,
)
from app.services.sms import SMSService, normalize_iranian_phone
from app.services.user import UserService

router = APIRouter(prefix="/auth", tags=["auth"])


def _extract_client_ip(request: Request) -> str | None:
    real_ip = request.headers.get("X-Real-IP")
    if real_ip and real_ip.strip():
        return real_ip.strip()
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded and forwarded.strip():
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else None


@router.post("/send-otp", response_model=OtpSentOut)
async def send_otp(body: SendOtpIn, request: Request):
    """Send SMS OTP via SMS.ir to the given Iranian mobile number"""
    client_ip = _extract_client_ip(request)
    result = await SMSService.send_otp(body.phone_number, client_ip=client_ip)
    return OtpSentOut(**result)


@router.post("/verify-otp", response_model=TokenOut)
def verify_otp(body: VerifyOtpIn, response: Response):
    """Verify SMS OTP code and log the user in"""
    normalized_phone = normalize_iranian_phone(body.phone_number)
    SMSService.verify_otp(normalized_phone, body.code)

    # Upsert user in database using canonical 09xxxxxxxxx phone format
    user = UserService().upsert_from_phone(phone_number=normalized_phone)

    # Create JWT token (using user.telegram_id as sub identifier)
    token = create_access_token(user.telegram_id)

    # Set session cookie
    response.set_cookie(
        key="fluxo_session",
        value=token,
        max_age=30 * 24 * 60 * 60,  # 30 days
        httponly=True,
        secure=True,
        samesite="none",
    )

    return TokenOut(access_token=token, user=user)


@router.post("/telegram", response_model=TokenOut)
def telegram_login(body: TelegramAuthIn):
    """Authenticate via Telegram Mini App initData"""
    tg_user = verify_telegram_init_data(body.init_data)
    if not tg_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Telegram initData",
        )
    user = UserService().upsert_from_telegram(
        telegram_id=tg_user["id"],
        username=tg_user.get("username"),
        first_name=tg_user.get("first_name"),
        last_name=tg_user.get("last_name"),
    )
    token = create_access_token(user.telegram_id)
    return TokenOut(access_token=token, user=user)


@router.post("/telegram-widget", response_model=TokenOut)
def telegram_widget_login(body: TelegramWidgetAuthIn, response: Response):
    """Authenticate via Telegram Login Widget (desktop browser)"""
    # Convert Pydantic model to dict for verification
    data = body.model_dump()
    
    tg_user = verify_telegram_widget_auth(data)
    if not tg_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Telegram widget authentication",
        )
    
    # Upsert user in database
    user = UserService().upsert_from_telegram(
        telegram_id=tg_user["id"],
        username=tg_user.get("username"),
        first_name=tg_user.get("first_name"),
        last_name=tg_user.get("last_name"),
    )
    
    # Create JWT token
    token = create_access_token(user.telegram_id)
    
    # Set session cookie (HttpOnly, Secure for HTTPS, SameSite=None for cross-site)
    response.set_cookie(
        key="fluxo_session",
        value=token,
        max_age=7 * 24 * 60 * 60,  # 7 days
        httponly=True,
        secure=True,  # Required for SameSite=None (HTTPS only)
        samesite="none",  # Allow cross-site cookies (GitHub Pages → PythonAnywhere)
    )
    
    return TokenOut(access_token=token, user=user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    """Logout and clear session cookie"""
    response.delete_cookie(key="fluxo_session")
    return None
