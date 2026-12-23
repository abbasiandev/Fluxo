from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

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

    @model_validator(mode="after")
    def validate_inquiry(self):
        for field in ("product_slug", "product_name", "customer_phone", "activation_email", "note"):
            val = getattr(self, field)
            if isinstance(val, str):
                cleaned = val.strip()
                setattr(self, field, cleaned or None)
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


class AdminInquiryOut(InquiryOut):
    id: int
    customer_phone: Optional[str] = None
    activation_email: Optional[str] = None
    note: Optional[str] = None


class InquiryStatusUpdate(BaseModel):
    status: InquiryStatus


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
