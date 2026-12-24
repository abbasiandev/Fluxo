from datetime import datetime
import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

_STRICT_EMAIL_RE = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$"
)


def validate_activation_email(value: Optional[str], *, required: bool) -> Optional[str]:
    if value is None:
        if required:
            raise ValueError("وارد کردن ایمیل فعال‌سازی معتبر الزامی است.")
        return None
    cleaned = value.strip().lower()
    if not cleaned:
        if required:
            raise ValueError("وارد کردن ایمیل فعال‌سازی معتبر الزامی است.")
        return None
    if len(cleaned) > 160 or any(ch.isspace() for ch in cleaned) or ".." in cleaned:
        raise ValueError("فرمت ایمیل فعال‌سازی معتبر نیست (مثال: name@gmail.com).")
    if not cleaned.isascii() or not _STRICT_EMAIL_RE.fullmatch(cleaned):
        raise ValueError("لطفاً یک ایمیل انگلیسی معتبر وارد کنید (مثال: name@gmail.com).")
    domain = cleaned.split("@", 1)[1]
    tld = domain.rsplit(".", 1)[-1]
    if len(tld) < 2 or not tld.isalpha():
        raise ValueError("دامنه ایمیل وارد شده معتبر نیست (مثال: name@gmail.com).")
    return cleaned

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    telegram_id: int
    username: Optional[str]
    first_name: Optional[str]
    last_name: Optional[str]
    phone_number: Optional[str]
    wallet: float
    is_active: bool
    created_at: str

class TelegramAuthIn(BaseModel):
    init_data: str  # raw Telegram.WebApp.initData string


class TelegramWidgetAuthIn(BaseModel):
    """Telegram Login Widget authentication data"""
    id: int
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    username: Optional[str] = None
    photo_url: Optional[str] = None
    auth_date: int
    hash: str


class SendOtpIn(BaseModel):
    phone_number: str = Field(..., description="شماره موبایل با فرمت 09xxxxxxxxx")


class VerifyOtpIn(BaseModel):
    phone_number: str = Field(...)
    code: str = Field(..., min_length=5, max_length=5)


class OtpSentOut(BaseModel):
    message: str
    phone_number: str
    expires_in: int
    resend_after: int


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str]
    category: str
    price: float
    duration_days: int
    activation_minutes: int
    activation_type: str
    is_active: bool


class ProductPriceUpdate(BaseModel):
    price: float = Field(gt=0)


class OrderCreate(BaseModel):
    product_id: int


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    status: Literal["pending", "processing", "completed", "failed"]
    price_paid: float
    account_email: Optional[str]
    note: Optional[str]
    created_at: str
    activated_at: Optional[str]


class TopupCreate(BaseModel):
    amount: float
    method: str = "card"


class TopupOut(BaseModel):
    id: int
    amount: float
    method: str
    status: str
    created_at: str


InquiryKind = Literal["order", "consult", "request_tool"]
InquiryStatus = Literal["pending", "contacted", "processing", "completed", "cancelled"]


class InquiryCreate(BaseModel):
    kind: InquiryKind = "order"
    product_slug: Optional[str] = Field(default=None, max_length=120)
    product_name: Optional[str] = Field(default=None, max_length=200)
    quoted_price: Optional[float] = Field(default=None, ge=0)
    customer_phone: Optional[str] = Field(default=None, max_length=40)
    activation_email: Optional[str] = Field(default=None, max_length=160)
    note: Optional[str] = Field(default=None, max_length=600)
    coupon_code: Optional[str] = Field(default=None, max_length=40)
    discount_toman: Optional[float] = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_inquiry(self):
        for field in ("product_slug", "product_name", "customer_phone", "activation_email", "note", "coupon_code"):
            val = getattr(self, field)
            if isinstance(val, str):
                cleaned = val.strip()
                setattr(self, field, cleaned or None)
        if self.coupon_code:
            self.coupon_code = self.coupon_code.upper()
            coupon_note = f"کد تخفیف: {self.coupon_code}"
            if self.discount_toman:
                coupon_note += f" (-{int(self.discount_toman):,} تومان)"
            if not self.note:
                self.note = coupon_note
            elif self.coupon_code not in self.note.upper():
                self.note = f"{self.note} | {coupon_note}"[:600]
        if self.kind == "order":
            self.activation_email = validate_activation_email(self.activation_email, required=True)
        elif self.activation_email is not None:
            self.activation_email = validate_activation_email(self.activation_email, required=False)
        if self.kind in ("consult", "request_tool") and not (self.customer_phone or self.note):
            raise ValueError("لطفاً شماره تماس یا توضیحات درخواست را وارد کنید")
        return self


class InquiryOut(BaseModel):
    tracking_code: str
    kind: InquiryKind
    product_slug: Optional[str] = None
    product_name: Optional[str] = None
    quoted_price: Optional[float] = None
    status: InquiryStatus
    created_at: str
    admin_note: Optional[str] = None
    updated_at: Optional[str] = None


class AdminInquiryOut(InquiryOut):
    id: int
    customer_phone: Optional[str] = None
    activation_email: Optional[str] = None
    note: Optional[str] = None
    payment_status: Optional[str] = None
    payment_ref_id: Optional[str] = None
    paid_amount_toman: Optional[float] = None


class InquiryStatusUpdate(BaseModel):
    status: InquiryStatus
    admin_note: Optional[str] = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def clean_admin_note(self):
        if self.admin_note is not None:
            cleaned = self.admin_note.strip()
            self.admin_note = cleaned or None
        return self


class AdminOrderStatusUpdate(BaseModel):
    status: Literal["pending", "processing", "completed", "failed"]
    note: Optional[str] = Field(default=None, max_length=1000)
    account_email: Optional[str] = Field(default=None, max_length=160)


TicketCategory = Literal["order_issue", "activation", "billing", "general"]
TicketStatus = Literal["open", "in_progress", "answered", "closed"]


class TicketCreate(BaseModel):
    subject: str = Field(..., min_length=3, max_length=160)
    category: TicketCategory = "general"
    message: str = Field(..., min_length=5, max_length=2000)
    tracking_code: Optional[str] = Field(default=None, max_length=32)
    customer_phone: Optional[str] = Field(default=None, max_length=40)

    @model_validator(mode="after")
    def clean_ticket_fields(self):
        self.subject = self.subject.strip()
        self.message = self.message.strip()
        if self.tracking_code is not None:
            cleaned = self.tracking_code.strip().upper()
            self.tracking_code = cleaned or None
        if self.customer_phone is not None:
            cleaned_phone = self.customer_phone.strip()
            self.customer_phone = cleaned_phone or None
        if len(self.subject) < 3:
            raise ValueError("موضوع تیکت باید حداقل ۳ کاراکتر باشد")
        if len(self.message) < 5:
            raise ValueError("متن پیام تیکت باید حداقل ۵ کاراکتر باشد")
        return self


class TicketReplyIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)

    @model_validator(mode="after")
    def clean_reply_message(self):
        self.message = self.message.strip()
        if not self.message:
            raise ValueError("متن پیام نمی‌تواند خالی باشد")
        return self


class AdminTicketReplyIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    status: Optional[TicketStatus] = "answered"

    @model_validator(mode="after")
    def clean_admin_reply_message(self):
        self.message = self.message.strip()
        if not self.message:
            raise ValueError("متن پاسخ نمی‌تواند خالی باشد")
        return self


class AdminTicketStatusUpdate(BaseModel):
    status: TicketStatus


class TicketMessageOut(BaseModel):
    id: int
    sender: Literal["customer", "admin"]
    body: str
    created_at: str


class TicketOut(BaseModel):
    id: int
    ticket_code: str
    customer_phone: str
    tracking_code: Optional[str] = None
    subject: str
    category: TicketCategory
    status: TicketStatus
    created_at: str
    updated_at: str
    messages: list[TicketMessageOut] = Field(default_factory=list)


ReviewStatus = Literal["pending", "approved", "rejected"]


class ReviewCreate(BaseModel):
    product_slug: str = Field(..., min_length=2, max_length=120)
    author_name: str = Field(..., min_length=2, max_length=60)
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=8, max_length=800)
    tracking_code: Optional[str] = Field(default=None, max_length=32)

    @model_validator(mode="after")
    def clean_review_fields(self):
        self.product_slug = self.product_slug.strip().lower()
        self.author_name = self.author_name.strip()
        self.comment = self.comment.strip()
        if self.tracking_code is not None:
            cleaned = self.tracking_code.strip().upper()
            self.tracking_code = cleaned or None
        if len(self.author_name) < 2:
            raise ValueError("نام نمایشی باید حداقل ۲ کاراکتر باشد")
        if len(self.comment) < 8:
            raise ValueError("متن دیدگاه باید حداقل ۸ کاراکتر باشد")
        return self


class ReviewPublicOut(BaseModel):
    id: int
    product_slug: str
    author_name: str
    rating: int
    comment: str
    is_verified_purchase: bool
    admin_reply: Optional[str] = None
    created_at: str


class ProductReviewsOut(BaseModel):
    product_slug: str
    count: int
    average_rating: float
    reviews: list[ReviewPublicOut]


class AdminReviewOut(ReviewPublicOut):
    status: ReviewStatus
    tracking_code: Optional[str] = None


class ReviewModerationUpdate(BaseModel):
    status: ReviewStatus
    admin_reply: Optional[str] = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def clean_reply(self):
        if self.admin_reply is not None:
            cleaned = self.admin_reply.strip()
            self.admin_reply = cleaned or None
        return self


CouponDiscountType = Literal["percent", "fixed"]


class CouponCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)
    discount_type: CouponDiscountType = "percent"
    discount_value: float = Field(..., gt=0)
    max_discount: Optional[float] = Field(default=None, gt=0)
    min_order_toman: float = Field(default=0, ge=0)
    max_uses: Optional[int] = Field(default=None, gt=0)
    expires_at: Optional[str] = Field(default=None, max_length=40)
    is_active: bool = True

    @model_validator(mode="after")
    def clean_coupon(self):
        self.code = self.code.strip().upper().replace(" ", "")
        if len(self.code) < 2:
            raise ValueError("کد تخفیف باید حداقل ۲ کاراکتر باشد")
        if self.discount_type == "percent" and self.discount_value > 100:
            raise ValueError("درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد")
        if self.expires_at is not None:
            cleaned = self.expires_at.strip()
            self.expires_at = cleaned or None
        return self


class CouponOut(BaseModel):
    code: str
    discount_type: CouponDiscountType
    discount_value: float
    max_discount: Optional[float] = None
    min_order_toman: float = 0
    max_uses: Optional[int] = None
    used_count: int = 0
    expires_at: Optional[str] = None
    is_active: bool = True
    created_at: str


class CouponValidateIn(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)
    amount_toman: float = Field(..., gt=0)


class CouponValidateOut(BaseModel):
    valid: bool
    code: str
    discount_toman: float = 0
    final_amount: float
    message: str


class PaymentConfigOut(BaseModel):
    online_payment_enabled: bool
    provider: str = "zarinpal"
    sandbox: bool = False


class PaymentRequestIn(BaseModel):
    product_slug: Optional[str] = Field(default=None, max_length=120)
    product_name: str = Field(..., min_length=2, max_length=200)
    amount_toman: float = Field(..., gt=0)
    customer_phone: str = Field(..., min_length=10, max_length=40)
    activation_email: str = Field(..., min_length=5, max_length=160)
    coupon_code: Optional[str] = Field(default=None, max_length=40)
    plan_label: Optional[str] = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def validate_payment_email(self):
        self.activation_email = validate_activation_email(self.activation_email, required=True) or ""
        return self


class PaymentRequestOut(BaseModel):
    tracking_code: str
    authority: str
    payment_url: str
    original_amount: float
    discount_toman: float
    final_amount: float


class RenewalOut(BaseModel):
    id: int
    tracking_code: str
    product_slug: Optional[str] = None
    product_name: str
    customer_phone: str
    duration_days: int
    activated_at: str
    expires_at: str
    reminded_at: Optional[str] = None
    status: str


class RenewalDispatchOut(BaseModel):
    dry_run: bool
    due_count: int
    sent_count: int
    skipped_reason: Optional[str] = None
    items: list[RenewalOut]


TelemetryErrorSource = Literal[
    "frontend_js",
    "frontend_promise",
    "frontend_api",
    "frontend_slow_api",
    "backend_500",
]
TelemetryBeaconKind = Literal["pageview", "vitals", "error"]


class AccountDashboardOut(BaseModel):
    orders: list[OrderOut] = Field(default_factory=list)
    inquiries: list[InquiryOut] = Field(default_factory=list)
    tickets: list[TicketOut] = Field(default_factory=list)


class SlowResourceIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=220)
    initiator: Optional[str] = Field(default=None, max_length=32)
    duration_ms: int = Field(..., ge=0, le=120000)
    wait_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    size_kb: Optional[int] = Field(default=None, ge=0, le=50000)


class TelemetryErrorIn(BaseModel):
    source: TelemetryErrorSource = "frontend_js"
    route: str = Field(default="/", max_length=200)
    message: str = Field(..., min_length=1, max_length=500)
    stack: Optional[str] = Field(default=None, max_length=1600)
    device: Optional[str] = Field(default=None, max_length=120)
    connection_type: Optional[str] = Field(default=None, max_length=32)


class TelemetryVitalsIn(BaseModel):
    route: str = Field(default="/", max_length=180)
    is_mobile: bool = False
    device: Optional[str] = Field(default=None, max_length=120)
    connection_type: Optional[str] = Field(default=None, max_length=32)
    protocol: Optional[str] = Field(default=None, max_length=24)
    nav_type: Optional[str] = Field(default=None, max_length=24)
    rtt_ms: Optional[int] = Field(default=None, ge=0, le=60000)
    downlink_mbps: Optional[float] = Field(default=None, ge=0, le=10000)
    transfer_kb: Optional[int] = Field(default=None, ge=0, le=100000)
    redirect_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    sw_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    dns_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    tcp_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    tls_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    server_wait_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    download_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    dom_parse_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    ttfb_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    fcp_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    inp_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    cls_milli: Optional[int] = Field(default=None, ge=0, le=120000)
    route_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    lcp_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    dom_interactive_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    load_total_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    prices_api_ms: Optional[int] = Field(default=None, ge=0, le=120000)
    slow_resources: list[SlowResourceIn] = Field(default_factory=list, max_length=8)


class TelemetryBeaconIn(BaseModel):
    kind: TelemetryBeaconKind
    route: str = Field(default="/", max_length=200)
    vitals: Optional[TelemetryVitalsIn] = None
    error: Optional[TelemetryErrorIn] = None
