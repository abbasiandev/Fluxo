from __future__ import annotations

import logging
import re

import httpx
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.metrics import record_payment_event
from app.db.client import execute
from app.schemas.schemas import InquiryCreate, PaymentRequestIn, PaymentRequestOut
from app.services.usd_auto_refresh import ensure_live_catalog_prices
from app.services.coupon import CouponService
from app.services.inquiry import InquiryService, normalize_phone

logger = logging.getLogger(__name__)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_ZARINPAL_HEADERS = {
    "Accept": "application/json",
    "Content-Type": "application/json",
}


_BUNDLES = {
    "bundle-developer": ("cursor-pro", "chatgpt-plus"),
    "bundle-creator": ("chatgpt-plus", "leonardo-ai-pro"),
    "bundle-video": ("runway-gen3-pro", "capcut-pro"),
}
_EXTENDED_PLANS = {
    "chatgpt-plus", "grok-ai", "gemini-advanced", "cursor-pro", "leonardo-ai-pro",
    "suno-ai-pro", "canva-pro", "capcut-pro", "spotify-premium", "youtube-premium",
}


def catalog_amount(slug: str, label: str | None, prices: dict[str, float]) -> int:
    """Mirror plan-variants.ts and bundles.ts, rounding half up to 1,000 toman."""
    missing = HTTPException(status_code=409, detail="قیمت یا پلن معتبر نیست. صفحه را دوباره بارگذاری کنید.")
    if slug in _BUNDLES:
        items = _BUNDLES[slug]
        if label or any(not prices.get(key) for key in items):
            raise missing
        base = sum(prices[key] for key in items)
        percent = 97
    else:
        if not prices.get(slug):
            raise missing
        base = prices[slug]
        if not label or (slug in _EXTENDED_PLANS and label == "۱ ماهه (استاندارد)"):
            return int(base)
        percent = {"۳ ماهه (ثبات نرخ دلار)": 294, "۶ ماهه (حرفه‌ای)": 582}.get(label, 0)
        if not percent or slug not in _EXTENDED_PLANS:
            raise missing
    return ((int(base) * percent + 50_000) // 100_000) * 1000


class ZarinpalService:
    def _api_base(self) -> str:
        return (
            "https://sandbox.zarinpal.com/pg/v4/payment"
            if settings.zarinpal_sandbox
            else "https://payment.zarinpal.com/pg/v4/payment"
        )

    def _startpay_base(self) -> str:
        return (
            "https://sandbox.zarinpal.com/pg/StartPay"
            if settings.zarinpal_sandbox
            else "https://payment.zarinpal.com/pg/StartPay"
        )

    def is_enabled(self) -> bool:
        return bool((settings.zarinpal_merchant_id or "").strip())

    def request_payment(self, payload: PaymentRequestIn) -> PaymentRequestOut:
        if not self.is_enabled():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="درگاه پرداخت آنلاین هنوز روی سرور فعال نشده است",
            )

        clean_phone = normalize_phone(payload.customer_phone)
        if not clean_phone or len(clean_phone) < 10:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="شماره موبایل معتبر وارد کنید.",
            )

        prices, *_ = ensure_live_catalog_prices()
        original_amount = catalog_amount(payload.product_slug or "", payload.plan_label, prices)
        if original_amount != payload.amount_toman:
            raise HTTPException(
                status_code=409,
                detail=f"قیمت به {original_amount:,} تومان تغییر کرده است. صفحه را دوباره بارگذاری و مبلغ را بررسی کنید.",
            )
        discount_toman = 0.0
        applied_coupon: str | None = None
        final_amount = original_amount

        if payload.coupon_code:
            check = CouponService().validate(payload.coupon_code, original_amount)
            if not check.valid:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.message)
            applied_coupon = check.code
            discount_toman = check.discount_toman
            final_amount = check.final_amount

        if final_amount < 1500:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="حداقل مبلغ قابل پرداخت آنلاین ۱,۵۰۰ تومان است.",
            )

        label = f"{payload.product_name} — {payload.plan_label}" if payload.plan_label else payload.product_name
        inquiry = InquiryService().create(
            InquiryCreate(
                kind="order",
                product_slug=payload.product_slug,
                product_name=label,
                quoted_price=final_amount,
                customer_phone=clean_phone,
                activation_email=payload.activation_email,
                note="سفارش از طریق درگاه پرداخت آنلاین",
                coupon_code=applied_coupon,
                discount_toman=discount_toman,
            )
        )

        # Use IRR (Rials) on both request.json and verify.json to avoid IRT/IRR ambiguity.
        amount_rial = int(round(final_amount)) * 10
        callback_url = f"{settings.frontend_url.rstrip('/')}/api/v1/payments/callback"
        metadata: dict[str, str] = {
            "mobile": clean_phone,
            "order_id": inquiry.tracking_code,
        }
        cleaned_email = (payload.activation_email or "").strip().lower()
        if cleaned_email and _EMAIL_RE.fullmatch(cleaned_email):
            metadata["email"] = cleaned_email

        req_body = {
            "merchant_id": settings.zarinpal_merchant_id.strip(),
            "amount": amount_rial,
            "currency": "IRR",
            "callback_url": callback_url,
            "description": f"سفارش {label} ({inquiry.tracking_code})"[:250],
            "metadata": metadata,
        }

        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    f"{self._api_base()}/request.json",
                    json=req_body,
                    headers=_ZARINPAL_HEADERS,
                )
                body = resp.json() if resp.content else {}
        except (httpx.HTTPError, ValueError):
            logger.exception("Payment gateway request failed for %s", inquiry.tracking_code)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="خطا در اتصال به درگاه پرداخت. لطفاً لحظاتی دیگر تلاش کنید.",
            )

        data = body.get("data") if isinstance(body, dict) else None
        errors = body.get("errors") if isinstance(body, dict) else None
        if not isinstance(data, dict) or data.get("code") != 100 or not data.get("authority"):
            logger.error(
                "Payment gateway rejected request: tracking=%s errors=%r data=%r",
                inquiry.tracking_code,
                errors,
                data,
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="ایجاد تراکنش بانکی ناموفق بود. لطفاً از طریق تلگرام ادامه دهید.",
            )

        authority = str(data["authority"])
        execute(
            """
            INSERT INTO payments (
                tracking_code, authority, amount_toman, coupon_code, discount_toman, status
            )
            VALUES (?, ?, ?, ?, ?, 'initiated')
            """,
            [inquiry.tracking_code, authority, final_amount, applied_coupon, discount_toman],
        )
        record_payment_event("requested")

        return PaymentRequestOut(
            tracking_code=inquiry.tracking_code,
            authority=authority,
            payment_url=f"{self._startpay_base()}/{authority}",
            original_amount=original_amount,
            discount_toman=discount_toman,
            final_amount=final_amount,
        )

    def verify_callback(self, authority: str, gateway_status: str) -> dict:
        clean_authority = (authority or "").strip()
        if not clean_authority:
            return {"ok": False, "code": "", "reason": "invalid_authority"}

        rs = execute(
            """
            SELECT tracking_code, amount_toman, coupon_code, status, ref_id
            FROM payments
            WHERE authority = ?
            """,
            [clean_authority],
        )
        if not rs.rows:
            return {"ok": False, "code": "", "reason": "not_found"}

        tracking_code, amount_toman, coupon_code, current_status, existing_ref = rs.rows[0].values
        if current_status == "paid":
            return {"ok": True, "code": str(tracking_code), "ref_id": str(existing_ref or "")}

        if (gateway_status or "").upper() != "OK":
            execute(
                "UPDATE payments SET status = 'cancelled' WHERE authority = ? AND status = 'initiated'",
                [clean_authority],
            )
            execute(
                "UPDATE preorders SET status = 'cancelled' WHERE tracking_code = ? AND status = 'pending'",
                [tracking_code],
            )
            record_payment_event("cancelled")
            return {"ok": False, "code": str(tracking_code), "reason": "cancelled"}

        if current_status == "verifying":
            return {"ok": False, "code": str(tracking_code), "reason": "in_progress"}

        claim_rs = execute(
            """
            UPDATE payments
            SET status = 'verifying'
            WHERE authority = ? AND status = 'initiated'
            RETURNING tracking_code
            """,
            [clean_authority],
        )
        if not claim_rs.rows:
            fresh_rs = execute(
                "SELECT status, ref_id FROM payments WHERE authority = ?",
                [clean_authority],
            )
            if fresh_rs.rows:
                fresh_status, fresh_ref = fresh_rs.rows[0].values
                if fresh_status == "paid":
                    return {"ok": True, "code": str(tracking_code), "ref_id": str(fresh_ref or "")}
                if fresh_status == "verifying":
                    return {"ok": False, "code": str(tracking_code), "reason": "in_progress"}
            return {"ok": False, "code": str(tracking_code), "reason": "already_processed"}

        # Match exact IRR amount from DB (request.json sent amount_toman * 10 in IRR).
        verify_body = {
            "merchant_id": settings.zarinpal_merchant_id.strip(),
            "amount": int(round(float(amount_toman))) * 10,
            "authority": clean_authority,
        }
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    f"{self._api_base()}/verify.json",
                    json=verify_body,
                    headers=_ZARINPAL_HEADERS,
                )
                body = resp.json() if resp.content else {}
        except (httpx.HTTPError, ValueError):
            logger.exception("Payment verification HTTP failure for %s", tracking_code)
            execute(
                "UPDATE payments SET status = 'initiated' WHERE authority = ? AND status = 'verifying'",
                [clean_authority],
            )
            return {"ok": False, "code": str(tracking_code), "reason": "verify_error"}

        data = body.get("data") if isinstance(body, dict) else None
        errors = body.get("errors") if isinstance(body, dict) else None
        code = data.get("code") if isinstance(data, dict) else None
        if code in (100, 101):
            ref_id = str(data.get("ref_id") or "")
            card_pan = str(data.get("card_pan") or "") or None
            finalized = execute(
                """
                UPDATE payments
                SET status = 'paid', ref_id = ?, card_pan = ?, verified_at = datetime('now')
                WHERE authority = ? AND status IN ('initiated', 'verifying')
                RETURNING authority
                """,
                [ref_id, card_pan, clean_authority],
            )
            execute(
                "UPDATE preorders SET status = 'processing' WHERE tracking_code = ?",
                [tracking_code],
            )
            if coupon_code and code == 100 and finalized.rows:
                try:
                    CouponService().increment_usage(str(coupon_code))
                except Exception:
                    logger.exception("Failed to increment coupon usage for %s", coupon_code)
            if finalized.rows:
                record_payment_event("paid")
            return {"ok": True, "code": str(tracking_code), "ref_id": ref_id}

        logger.error("Payment verify rejected: tracking=%s errors=%r data=%r", tracking_code, errors, data)
        execute(
            "UPDATE payments SET status = 'failed' WHERE authority = ? AND status IN ('initiated', 'verifying')",
            [clean_authority],
        )
        execute(
            "UPDATE preorders SET status = 'cancelled' WHERE tracking_code = ? AND status = 'pending'",
            [tracking_code],
        )
        record_payment_event("failed")
        return {"ok": False, "code": str(tracking_code), "reason": "verify_failed"}
