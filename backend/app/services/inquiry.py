from __future__ import annotations

import secrets
from typing import Optional

from app.db.client import execute
from app.schemas.schemas import AdminInquiryOut, InquiryCreate, InquiryOut

_TRACKING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_PERSIAN_ARABIC_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
_INQUIRY_COLS = [
    "id",
    "tracking_code",
    "kind",
    "product_slug",
    "product_name",
    "quoted_price",
    "customer_phone",
    "activation_email",
    "note",
    "status",
    "created_at",
]


def normalize_phone(phone: Optional[str]) -> Optional[str]:
    if not phone:
        return None
    ascii_text = phone.translate(_PERSIAN_ARABIC_DIGITS).strip()
    if not ascii_text:
        return None
    digits = "".join(ch for ch in ascii_text if ch.isdigit())
    if not digits:
        return None
    if digits.startswith("0098") and len(digits) >= 14:
        digits = "0" + digits[4:]
    elif digits.startswith("98") and len(digits) >= 12:
        digits = "0" + digits[2:]
    elif digits.startswith("9") and len(digits) == 10:
        digits = "0" + digits
    if len(digits) == 11 and digits.startswith("09"):
        return digits
    return digits[:20]


def generate_tracking_code() -> str:
    return "FLX-" + "".join(secrets.choice(_TRACKING_ALPHABET) for _ in range(6))


def _row_to_dict(row) -> dict:
    return dict(zip(_INQUIRY_COLS, row.values))


def _row_to_public(row) -> InquiryOut:
    data = _row_to_dict(row)
    return InquiryOut(**{k: v for k, v in data.items() if k in InquiryOut.model_fields})


def _row_to_admin(row) -> AdminInquiryOut:
    data = _row_to_dict(row)
    return AdminInquiryOut(**{k: v for k, v in data.items() if k in AdminInquiryOut.model_fields})


class InquiryService:
    def create(self, payload: InquiryCreate) -> InquiryOut:
        normalized_phone = normalize_phone(payload.customer_phone)
        last_error: Optional[Exception] = None
        for _ in range(5):
            code = generate_tracking_code()
            try:
                rs = execute(
                    """
                    INSERT INTO preorders (
                        tracking_code, kind, product_slug, product_name,
                        quoted_price, customer_phone, activation_email, note, status
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
                    RETURNING id, tracking_code, kind, product_slug, product_name,
                              quoted_price, customer_phone, activation_email, note, status, created_at
                    """,
                    [
                        code,
                        payload.kind,
                        payload.product_slug,
                        payload.product_name,
                        payload.quoted_price,
                        normalized_phone,
                        payload.activation_email,
                        payload.note,
                    ],
                )
                if rs.rows:
                    return _row_to_public(rs.rows[0])
            except Exception as err:
                last_error = err
                if "UNIQUE" not in str(err).upper() and "CONSTRAINT" not in str(err).upper():
                    raise
        raise RuntimeError(f"Failed to allocate unique tracking code: {last_error}")

    def track(self, code: str, phone: Optional[str] = None) -> Optional[InquiryOut]:
        clean_code = (code or "").strip().upper()
        if not clean_code:
            return None
        rs = execute(
            """
            SELECT id, tracking_code, kind, product_slug, product_name,
                   quoted_price, customer_phone, activation_email, note, status, created_at
            FROM preorders
            WHERE tracking_code = ?
            """,
            [clean_code],
        )
        if not rs.rows:
            return None
        data = _row_to_dict(rs.rows[0])
        stored_phone = data.get("customer_phone")
        if stored_phone:
            provided_phone = normalize_phone(phone)
            if not provided_phone or provided_phone != stored_phone:
                return None
        return _row_to_public(rs.rows[0])

    def list_for_phone(self, phone: str) -> list[InquiryOut]:
        normalized = normalize_phone(phone)
        if not normalized:
            return []
        rs = execute(
            """
            SELECT id, tracking_code, kind, product_slug, product_name,
                   quoted_price, customer_phone, activation_email, note, status, created_at
            FROM preorders
            WHERE customer_phone = ?
            ORDER BY created_at DESC, id DESC
            LIMIT 50
            """,
            [normalized],
        )
        return [_row_to_public(row) for row in rs.rows]

    def list_for_telegram_id(self, telegram_id: int) -> list[InquiryOut]:
        rs = execute(
            """
            SELECT p.id, p.tracking_code, p.kind, p.product_slug, p.product_name,
                   p.quoted_price, p.customer_phone, p.activation_email, p.note, p.status, p.created_at
            FROM preorders p
            JOIN users u ON u.phone_number = p.customer_phone
            WHERE u.telegram_id = ? AND u.phone_number IS NOT NULL
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 50
            """,
            [telegram_id],
        )
        return [_row_to_public(row) for row in rs.rows]

    def list_recent(self, limit: int = 50) -> list[AdminInquiryOut]:
        safe_limit = max(1, min(int(limit), 200))
        rs = execute(
            """
            SELECT id, tracking_code, kind, product_slug, product_name,
                   quoted_price, customer_phone, activation_email, note, status, created_at
            FROM preorders
            ORDER BY created_at DESC, id DESC
            LIMIT ?
            """,
            [safe_limit],
        )
        return [_row_to_admin(row) for row in rs.rows]

    def update_status(self, tracking_code: str, status: str) -> Optional[AdminInquiryOut]:
        clean_code = (tracking_code or "").strip().upper()
        if not clean_code:
            return None
        rs = execute(
            """
            UPDATE preorders
            SET status = ?
            WHERE tracking_code = ?
            RETURNING id, tracking_code, kind, product_slug, product_name,
                      quoted_price, customer_phone, activation_email, note, status, created_at
            """,
            [status, clean_code],
        )
        if not rs.rows:
            return None
        return _row_to_admin(rs.rows[0])
