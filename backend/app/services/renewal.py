from __future__ import annotations

import logging
import re
from typing import Optional

import httpx

from app.core.config import settings
from app.db.client import execute
from app.schemas.schemas import AdminInquiryOut, RenewalDispatchOut, RenewalOut
from app.services.inquiry import normalize_phone

logger = logging.getLogger(__name__)

_RENEWAL_COLS = [
    "id",
    "tracking_code",
    "product_slug",
    "product_name",
    "customer_phone",
    "duration_days",
    "activated_at",
    "expires_at",
    "reminded_at",
    "status",
]


def _row_to_renewal(row) -> RenewalOut:
    return RenewalOut(**dict(zip(_RENEWAL_COLS, row.values)))


def infer_duration_days(text: Optional[str]) -> int:
    if not text:
        return 30
    lowered = text.lower()
    if any(token in lowered for token in ("۱ سال", "1 سال", "12 ماه", "۱۲ ماه", "سالانه", "12m")):
        return 365
    if any(token in lowered for token in ("۶ ماه", "6 ماه", "6m")):
        return 180
    if any(token in lowered for token in ("۳ ماه", "3 ماه", "3m")):
        return 90
    return 30


class RenewalService:
    SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify"

    def schedule_from_inquiry(self, inquiry: AdminInquiryOut) -> Optional[RenewalOut]:
        phone = normalize_phone(inquiry.customer_phone)
        if not phone or not re.fullmatch(r"09\d{9}", phone):
            return None
        days = infer_duration_days(f"{inquiry.product_name or ''} {inquiry.note or ''}")
        rs = execute(
            """
            INSERT INTO renewal_reminders (
                tracking_code, product_slug, product_name, customer_phone,
                duration_days, activated_at, expires_at, reminded_at, status
            )
            VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now', ?), NULL, 'active')
            ON CONFLICT(tracking_code) DO UPDATE SET
                product_name   = excluded.product_name,
                customer_phone = excluded.customer_phone,
                duration_days  = excluded.duration_days,
                expires_at     = excluded.expires_at,
                status         = 'active'
            RETURNING id, tracking_code, product_slug, product_name, customer_phone,
                      duration_days, activated_at, expires_at, reminded_at, status
            """,
            [
                inquiry.tracking_code,
                inquiry.product_slug,
                inquiry.product_name or "اشتراک فلوکسو",
                phone,
                days,
                f"+{days} days",
            ],
        )
        if not rs.rows:
            return None
        return _row_to_renewal(rs.rows[0])

    def list_upcoming(self, limit: int = 50) -> list[RenewalOut]:
        safe_limit = max(1, min(int(limit), 200))
        rs = execute(
            """
            SELECT id, tracking_code, product_slug, product_name, customer_phone,
                   duration_days, activated_at, expires_at, reminded_at, status
            FROM renewal_reminders
            WHERE status = 'active'
            ORDER BY expires_at ASC
            LIMIT ?
            """,
            [safe_limit],
        )
        return [_row_to_renewal(row) for row in rs.rows]

    def _send_renewal_sms(self, phone: str, product_name: str) -> bool:
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "x-api-key": settings.sms_ir_api_key,
        }
        payload = {
            "mobile": phone,
            "templateId": int(settings.sms_ir_renewal_template_id),
            "parameters": [
                {
                    "name": settings.sms_ir_renewal_param_name,
                    "value": product_name[:25],
                }
            ],
        }
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(self.SMS_IR_VERIFY_URL, json=payload, headers=headers)
            body = resp.json() if resp.content else {}
            return resp.status_code == 200 and isinstance(body, dict) and body.get("status") == 1

    def dispatch_due(self, dry_run: bool = False) -> RenewalDispatchOut:
        rs = execute(
            """
            SELECT id, tracking_code, product_slug, product_name, customer_phone,
                   duration_days, activated_at, expires_at, reminded_at, status
            FROM renewal_reminders
            WHERE status = 'active'
              AND reminded_at IS NULL
              AND datetime(expires_at) <= datetime('now', '+3 days')
              AND datetime(expires_at) >= datetime('now', '-1 day')
            ORDER BY expires_at ASC
            LIMIT 100
            """
        )
        due_items = [_row_to_renewal(row) for row in rs.rows]

        if dry_run:
            return RenewalDispatchOut(
                dry_run=True,
                due_count=len(due_items),
                sent_count=0,
                items=due_items,
            )

        if not settings.sms_ir_api_key.strip() or int(settings.sms_ir_renewal_template_id or 0) <= 0:
            return RenewalDispatchOut(
                dry_run=False,
                due_count=len(due_items),
                sent_count=0,
                skipped_reason="SMS_IR_RENEWAL_TEMPLATE_ID not configured",
                items=due_items,
            )

        sent = 0
        for item in due_items:
            try:
                if self._send_renewal_sms(item.customer_phone, item.product_name):
                    execute(
                        "UPDATE renewal_reminders SET reminded_at = datetime('now') WHERE id = ?",
                        [item.id],
                    )
                    sent += 1
            except Exception:
                logger.exception("Failed sending renewal reminder for %s", item.tracking_code)

        return RenewalDispatchOut(
            dry_run=False,
            due_count=len(due_items),
            sent_count=sent,
            items=due_items,
        )
