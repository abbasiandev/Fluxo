import re
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.v1.endpoints import admin as admin_endpoint
from app.core.config import settings
from app.db.client import ResultSet, Row
from app.main import app
from app.schemas.schemas import TicketCreate
from app.services.inquiry import InquiryService
from app.services.ticket import TicketService, generate_ticket_code


class TicketsAndAdminTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_generate_ticket_code_format(self) -> None:
        self.assertRegex(generate_ticket_code(), re.compile(r"^TKT-[A-Z2-9]{6}$"))

    def test_ticket_create_validation(self) -> None:
        with self.assertRaises(ValidationError):
            TicketCreate(subject="ab", message="Valid message here", customer_phone="09120001122")
        with self.assertRaises(ValidationError):
            TicketCreate(subject="Valid subject", message="hi", customer_phone="09120001122")
        ok = TicketCreate(
            subject=" مشکل در فعال‌سازی ",
            category="activation",
            message=" لطفاً بررسی کنید ",
            tracking_code="flx-abc234",
            customer_phone="۰۹۱۲۳۴۵۶۷۸۹",
        )
        self.assertEqual(ok.subject, "مشکل در فعال‌سازی")
        self.assertEqual(ok.tracking_code, "FLX-ABC234")

    def test_ticket_create_and_track_enforces_phone(self) -> None:
        ticket_row = Row(
            values=(
                7,
                "TKT-ABC234",
                "09123456789",
                "FLX-111AAA",
                "مشکل فعال‌سازی",
                "activation",
                "open",
                "2026-12-24 16:00:00",
                "2026-12-24 16:00:00",
            )
        )
        msg_row = Row(values=(11, "customer", "اکانت هنوز فعال نشده", "2026-12-24 16:00:00"))
        msg_list_row = Row(values=(11, 7, "customer", "اکانت هنوز فعال نشده", "2026-12-24 16:00:00"))

        with (
            patch("app.services.ticket.generate_ticket_code", return_value="TKT-ABC234"),
            patch(
                "app.services.ticket.execute",
                side_effect=[ResultSet(rows=[ticket_row]), ResultSet(rows=[msg_row])],
            ),
        ):
            created = TicketService().create(
                TicketCreate(
                    subject="مشکل فعال‌سازی",
                    category="activation",
                    message="اکانت هنوز فعال نشده",
                    tracking_code="FLX-111AAA",
                    customer_phone="+989123456789",
                )
            )
        self.assertEqual(created.ticket_code, "TKT-ABC234")
        self.assertEqual(created.customer_phone, "09123456789")
        self.assertEqual(len(created.messages), 1)

        with patch("app.services.ticket.execute", return_value=ResultSet(rows=[ticket_row])):
            self.assertIsNone(TicketService().track("TKT-ABC234", "09129998877"))

        with patch(
            "app.services.ticket.execute",
            side_effect=[ResultSet(rows=[ticket_row]), ResultSet(rows=[msg_list_row])],
        ):
            found = TicketService().track("tkt-abc234", "۰۹۱۲۳۴۵۶۷۸۹")
        self.assertIsNotNone(found)
        self.assertEqual(found.messages[0].body, "اکانت هنوز فعال نشده")

    def test_ticket_customer_and_admin_replies(self) -> None:
        ticket_row_open = Row(
            values=(
                9,
                "TKT-REP123",
                "09120001122",
                None,
                "سوال درباره تمدید",
                "general",
                "open",
                "2026-12-24 16:00:00",
                "2026-12-24 16:05:00",
            )
        )
        ticket_row_answered = Row(
            values=(
                9,
                "TKT-REP123",
                "09120001122",
                None,
                "سوال درباره تمدید",
                "general",
                "answered",
                "2026-12-24 16:00:00",
                "2026-12-24 16:10:00",
            )
        )
        phone_row = Row(values=("09120001122",))
        messages = [
            Row(values=(1, 9, "customer", "سلام تمدید چطور انجام می‌شود؟", "2026-12-24 16:00:00")),
            Row(values=(2, 9, "admin", "از صفحه محصول قابل انجام است.", "2026-12-24 16:10:00")),
        ]

        with patch(
            "app.services.ticket.execute",
            side_effect=[
                ResultSet(rows=[phone_row]),
                ResultSet(rows=[ticket_row_answered]),
                ResultSet(rows=[]),
                ResultSet(rows=[ticket_row_open]),
                ResultSet(rows=messages[:1]),
            ],
        ):
            reopened = TicketService().reply_as_customer("tkt-rep123", 42, "ممنون، یک سوال دیگر")
        self.assertIsNotNone(reopened)
        self.assertEqual(reopened.status, "open")

        with patch(
            "app.services.ticket.execute",
            side_effect=[
                ResultSet(rows=[ticket_row_open]),
                ResultSet(rows=[]),
                ResultSet(rows=[ticket_row_answered]),
                ResultSet(rows=messages),
            ],
        ):
            answered = TicketService().reply_as_admin("TKT-REP123", "از صفحه محصول قابل انجام است.", "answered")
        self.assertIsNotNone(answered)
        self.assertEqual(answered.status, "answered")
        self.assertEqual(len(answered.messages), 2)
        self.assertEqual(answered.messages[1].sender, "admin")

    def test_inquiry_update_status_saves_admin_note_and_payment_fields(self) -> None:
        updated_base = Row(
            values=(
                3,
                "FLX-PAY123",
                "order",
                "chatgpt-plus",
                "چت‌جی‌پی‌تی پلاس",
                6386000.0,
                "09123456789",
                "buyer@example.com",
                "توضیح مشتری",
                "processing",
                "2026-12-24 15:00:00",
            )
        )
        refreshed_joined = Row(
            values=(
                3,
                "FLX-PAY123",
                "order",
                "chatgpt-plus",
                "چت‌جی‌پی‌تی پلاس",
                6386000.0,
                "09123456789",
                "buyer@example.com",
                "توضیح مشتری",
                "processing",
                "2026-12-24 15:00:00",
                "در حال فعال‌سازی روی ایمیل شما هستیم",
                "2026-12-24 15:10:00",
                "verified",
                "987654321",
                6386000.0,
            )
        )
        with patch(
            "app.services.inquiry.execute",
            side_effect=[
                ResultSet(rows=[updated_base]),
                ResultSet(rows=[]),
                ResultSet(rows=[refreshed_joined]),
            ],
        ):
            out = InquiryService().update_status(
                "FLX-PAY123",
                "processing",
                admin_note="در حال فعال‌سازی روی ایمیل شما هستیم",
                update_note=True,
            )
        self.assertIsNotNone(out)
        self.assertEqual(out.admin_note, "در حال فعال‌سازی روی ایمیل شما هستیم")
        self.assertEqual(out.payment_status, "verified")
        self.assertEqual(out.payment_ref_id, "987654321")

    def test_admin_endpoints_auth_and_panel_html(self) -> None:
        resp_panel = self.client.get("/api/v1/admin/panel")
        self.assertEqual(resp_panel.status_code, 200)
        html = resp_panel.text
        self.assertIn("تیکت‌های پشتیبانی", html)
        self.assertIn("سفارش‌ها و وضعیت خرید", html)
        self.assertIn("/api/v1/admin/tickets", html)
        self.assertIn("ذخیره وضعیت", html)
        self.assertIn("برگشتی از درگاه (لغو توسط کاربر)", html)
        self.assertIn("ناتمام در درگاه", html)
        self.assertIn("پرداخت موفق", html)
        self.assertNotIn("tab-reviews", html)

        with patch.object(settings, "admin_secret", "test-secret-key"):
            unauth = self.client.get("/api/v1/admin/tickets", headers={"X-Admin-Key": "wrong"})
            self.assertEqual(unauth.status_code, 401)
            with patch.object(admin_endpoint, "TicketService") as mock_svc:
                mock_svc.return_value.list_admin.return_value = []
                authed = self.client.get("/api/v1/admin/tickets", headers={"X-Admin-Key": "test-secret-key"})
                self.assertEqual(authed.status_code, 200)
                self.assertEqual(authed.json(), [])


if __name__ == "__main__":
    unittest.main()
