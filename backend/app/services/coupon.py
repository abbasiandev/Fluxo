from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from app.db.client import execute
from app.schemas.schemas import CouponCreate, CouponOut, CouponValidateOut

_COUPON_COLS = [
    "code",
    "discount_type",
    "discount_value",
    "max_discount",
    "min_order_toman",
    "max_uses",
    "used_count",
    "expires_at",
    "is_active",
    "created_at",
]


def _round_thousand(value: float) -> float:
    return float(round(value / 1000.0) * 1000)


def _row_to_coupon(row) -> CouponOut:
    data = dict(zip(_COUPON_COLS, row.values))
    data["is_active"] = bool(data.get("is_active"))
    return CouponOut(**data)


def _is_expired(expires_at: Optional[str]) -> bool:
    if not expires_at:
        return False
    raw = expires_at.strip().replace("Z", "+00:00").replace(" ", "T")
    try:
        parsed = datetime.fromisoformat(raw)
    except ValueError:
        return False
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) > parsed


class CouponService:
    def get(self, code: str) -> Optional[CouponOut]:
        clean = (code or "").strip().upper()
        if not clean:
            return None
        rs = execute(
            """
            SELECT code, discount_type, discount_value, max_discount, min_order_toman,
                   max_uses, used_count, expires_at, is_active, created_at
            FROM coupons
            WHERE code = ?
            """,
            [clean],
        )
        if not rs.rows:
            return None
        return _row_to_coupon(rs.rows[0])

    def validate(self, code: str, amount_toman: float) -> CouponValidateOut:
        clean = (code or "").strip().upper()
        base_amount = max(0.0, float(amount_toman))
        coupon = self.get(clean)
        if not coupon or not coupon.is_active:
            return CouponValidateOut(
                valid=False,
                code=clean,
                discount_toman=0,
                final_amount=base_amount,
                message="کد تخفیف وارد شده معتبر نیست یا غیرفعال شده است.",
            )
        if _is_expired(coupon.expires_at):
            return CouponValidateOut(
                valid=False,
                code=clean,
                discount_toman=0,
                final_amount=base_amount,
                message="مهلت استفاده از این کد تخفیف به پایان رسیده است.",
            )
        if coupon.max_uses is not None and coupon.used_count >= coupon.max_uses:
            return CouponValidateOut(
                valid=False,
                code=clean,
                discount_toman=0,
                final_amount=base_amount,
                message="ظرفیت استفاده از این کد تخفیف تکمیل شده است.",
            )
        if base_amount < coupon.min_order_toman:
            return CouponValidateOut(
                valid=False,
                code=clean,
                discount_toman=0,
                final_amount=base_amount,
                message=f"حداقل مبلغ سفارش برای این کد {int(coupon.min_order_toman):,} تومان است.",
            )

        if coupon.discount_type == "percent":
            raw_discount = base_amount * (coupon.discount_value / 100.0)
            if coupon.max_discount is not None:
                raw_discount = min(raw_discount, coupon.max_discount)
        else:
            raw_discount = coupon.discount_value

        discount = _round_thousand(max(0.0, raw_discount))
        final_amount = max(2000.0, base_amount - discount) if base_amount >= 2000.0 else base_amount
        actual_discount = max(0.0, base_amount - final_amount)

        return CouponValidateOut(
            valid=True,
            code=coupon.code,
            discount_toman=actual_discount,
            final_amount=final_amount,
            message=f"کد تخفیف {coupon.code} با موفقیت اعمال شد.",
        )

    def increment_usage(self, code: str) -> bool:
        clean = (code or "").strip().upper()
        if not clean:
            return False
        rs = execute(
            """
            UPDATE coupons
            SET used_count = used_count + 1
            WHERE code = ? AND (max_uses IS NULL OR used_count < max_uses)
            RETURNING used_count
            """,
            [clean],
        )
        return bool(rs.rows)

    def create_or_update(self, payload: CouponCreate) -> CouponOut:
        rs = execute(
            """
            INSERT INTO coupons (
                code, discount_type, discount_value, max_discount,
                min_order_toman, max_uses, expires_at, is_active
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(code) DO UPDATE SET
                discount_type   = excluded.discount_type,
                discount_value  = excluded.discount_value,
                max_discount    = excluded.max_discount,
                min_order_toman = excluded.min_order_toman,
                max_uses        = excluded.max_uses,
                expires_at      = excluded.expires_at,
                is_active       = excluded.is_active
            RETURNING code, discount_type, discount_value, max_discount, min_order_toman,
                      max_uses, used_count, expires_at, is_active, created_at
            """,
            [
                payload.code,
                payload.discount_type,
                payload.discount_value,
                payload.max_discount,
                payload.min_order_toman,
                payload.max_uses,
                payload.expires_at,
                1 if payload.is_active else 0,
            ],
        )
        return _row_to_coupon(rs.rows[0])

    def list_all(self) -> list[CouponOut]:
        rs = execute(
            """
            SELECT code, discount_type, discount_value, max_discount, min_order_toman,
                   max_uses, used_count, expires_at, is_active, created_at
            FROM coupons
            ORDER BY created_at DESC
            """
        )
        return [_row_to_coupon(row) for row in rs.rows]

    def toggle_active(self, code: str, is_active: bool) -> Optional[CouponOut]:
        clean = (code or "").strip().upper()
        rs = execute(
            """
            UPDATE coupons SET is_active = ? WHERE code = ?
            RETURNING code, discount_type, discount_value, max_discount, min_order_toman,
                      max_uses, used_count, expires_at, is_active, created_at
            """,
            [1 if is_active else 0, clean],
        )
        if not rs.rows:
            return None
        return _row_to_coupon(rs.rows[0])

    def delete(self, code: str) -> bool:
        clean = (code or "").strip().upper()
        rs = execute("DELETE FROM coupons WHERE code = ? RETURNING code", [clean])
        return bool(rs.rows)
