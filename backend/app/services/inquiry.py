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
    "admin_note",
    "updated_at",
    "payment_status",
    "payment_ref_id",
    "paid_amount_toman",
]

_SELECT_PUBLIC_JOINED = """
    SELECT p.id, p.tracking_code, p.kind, p.product_slug, p.product_name,
           p.quoted_price, p.customer_phone, p.activation_email, p.note, p.status, p.created_at,
           n.admin_note, n.updated_at
    FROM preorders p
    LEFT JOIN preorder_admin_notes n ON n.tracking_code = p.tracking_code
"""

_SELECT_ADMIN_JOINED = """
    SELECT p.id, p.tracking_code, p.kind, p.product_slug, p.product_name,
           p.quoted_price, p.customer_phone, p.activation_email, p.note, p.status, p.created_at,
           n.admin_note, n.updated_at,
           (SELECT pay.status FROM payments pay WHERE pay.tracking_code = p.tracking_code ORDER BY pay.id DESC LIMIT 1) AS payment_status,
           (SELECT pay.ref_id FROM payments pay WHERE pay.tracking_code = p.tracking_code ORDER BY pay.id DESC LIMIT 1) AS payment_ref_id,
           (SELECT pay.amount_toman FROM payments pay WHERE pay.tracking_code = p.tracking_code ORDER BY pay.id DESC LIMIT 1) AS paid_amount_toman
    FROM preorders p
    LEFT JOIN preorder_admin_notes n ON n.tracking_code = p.tracking_code
"""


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
            f"{_SELECT_PUBLIC_JOINED} WHERE p.tracking_code = ?",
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
            f"""
            {_SELECT_PUBLIC_JOINED}
            WHERE p.customer_phone = ?
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 50
            """,
            [normalized],
        )
        return [_row_to_public(row) for row in rs.rows]

    def list_for_telegram_id(self, telegram_id: int) -> list[InquiryOut]:
        rs = execute(
            f"""
            {_SELECT_PUBLIC_JOINED}
            JOIN users u ON u.phone_number = p.customer_phone
            WHERE u.telegram_id = ? AND u.phone_number IS NOT NULL
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 50
            """,
            [telegram_id],
        )
        return [_row_to_public(row) for row in rs.rows]

    def list_recent(
        self,
        limit: int = 100,
        status_filter: Optional[str] = None,
        kind_filter: Optional[str] = None,
        search: Optional[str] = None,
    ) -> list[AdminInquiryOut]:
        safe_limit = max(1, min(int(limit), 200))
        clauses: list[str] = []
        args: list = []
        if status_filter and status_filter.strip():
            clauses.append("p.status = ?")
            args.append(status_filter.strip())
        if kind_filter and kind_filter.strip():
            clauses.append("p.kind = ?")
            args.append(kind_filter.strip())
        if search and search.strip():
            q = f"%{search.strip()}%"
            q_upper = f"%{search.strip().upper()}%"
            clauses.append(
                "(UPPER(p.tracking_code) LIKE ? OR p.customer_phone LIKE ? OR LOWER(COALESCE(p.activation_email, '')) LIKE LOWER(?) OR LOWER(COALESCE(p.product_name, '')) LIKE LOWER(?))"
            )
            args.extend([q_upper, q, q, q])
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        args.append(safe_limit)
        rs = execute(
            f"""
            {_SELECT_ADMIN_JOINED}
            {where_sql}
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT ?
            """,
            args,
        )
        return [_row_to_admin(row) for row in rs.rows]

    def update_status(
        self,
        tracking_code: str,
        status: str,
        admin_note: Optional[str] = None,
        update_note: bool = False,
    ) -> Optional[AdminInquiryOut]:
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
        if update_note or admin_note is not None:
            cleaned_note = admin_note.strip() if isinstance(admin_note, str) else None
            if cleaned_note == "":
                cleaned_note = None
            execute(
                """
                INSERT INTO preorder_admin_notes (tracking_code, admin_note, updated_at)
                VALUES (?, ?, datetime('now'))
                ON CONFLICT(tracking_code) DO UPDATE
                SET admin_note = excluded.admin_note,
                    updated_at = datetime('now')
                """,
                [clean_code, cleaned_note],
            )
            refreshed = execute(
                f"{_SELECT_ADMIN_JOINED} WHERE p.tracking_code = ?",
                [clean_code],
            )
            if refreshed.rows:
                return _row_to_admin(refreshed.rows[0])
            item = _row_to_admin(rs.rows[0])
            item.admin_note = cleaned_note
            return item
        return _row_to_admin(rs.rows[0])
