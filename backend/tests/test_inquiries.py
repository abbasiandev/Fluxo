import re
import unittest
from unittest.mock import patch

from pydantic import ValidationError

from app.db.client import ResultSet, Row
from app.schemas.schemas import InquiryCreate
from app.services.inquiry import InquiryService, generate_tracking_code, normalize_phone


class InquiryServiceTests(unittest.TestCase):
    def test_normalize_phone_handles_persian_and_country_code(self) -> None:
        self.assertEqual(normalize_phone("۰۹۱۲۳۴۵۶۷۸۹"), "09123456789")
        self.assertEqual(normalize_phone("+989123456789"), "09123456789")
        self.assertEqual(normalize_phone("00989123456789"), "09123456789")
        self.assertEqual(normalize_phone("9123456789"), "09123456789")
        self.assertIsNone(normalize_phone("   "))
        self.assertIsNone(normalize_phone(None))

    def test_generate_tracking_code_format(self) -> None:
        code = generate_tracking_code()
        self.assertRegex(code, re.compile(r"^FLX-[A-Z2-9]{6}$"))

    def test_inquiry_create_requires_phone_or_note_for_consult(self) -> None:
        with self.assertRaises(ValidationError):
            InquiryCreate(kind="consult")
        with self.assertRaises(ValidationError):
            InquiryCreate(kind="request_tool", note="   ")
        ok = InquiryCreate(kind="request_tool", note="Perplexity Pro", customer_phone="09120001122")
        self.assertEqual(ok.note, "Perplexity Pro")

    def test_order_requires_valid_activation_email(self) -> None:
        for bad_email in (None, "", "   ", "not-an-email", "a@b", "test@domain..com", "تست@gmail.com"):
            with self.subTest(email=bad_email):
                with self.assertRaises(ValidationError):
                    InquiryCreate(
                        kind="order",
                        product_slug="claude-pro",
                        product_name="کلاد پرو",
                        quoted_price=6069000.0,
                        activation_email=bad_email,
                    )
        ok = InquiryCreate(
            kind="order",
            product_slug="claude-pro",
            product_name="کلاد پرو",
            quoted_price=6069000.0,
            activation_email="  User@Gmail.COM ",
        )
        self.assertEqual(ok.activation_email, "user@gmail.com")

    def test_create_returns_public_record_without_sensitive_fields(self) -> None:
        fake_row = Row(
            values=(
                1,
                "FLX-ABC234",
                "order",
                "claude-pro",
                "کلاد پرو",
                6069000.0,
                "09123456789",
                "user@example.com",
                None,
                "pending",
                "2026-12-23 16:00:00",
            )
        )
        with (
            patch("app.services.inquiry.generate_tracking_code", return_value="FLX-ABC234"),
            patch("app.services.inquiry.execute", return_value=ResultSet(rows=[fake_row])) as mock_exec,
        ):
            created = InquiryService().create(
                InquiryCreate(
                    kind="order",
                    product_slug="claude-pro",
                    product_name="کلاد پرو",
                    quoted_price=6069000.0,
                    customer_phone="۰۹۱۲۳۴۵۶۷۸۹",
                    activation_email="user@example.com",
                )
            )
        self.assertEqual(created.tracking_code, "FLX-ABC234")
        self.assertEqual(created.status, "pending")
        self.assertFalse(hasattr(created, "activation_email"))
        self.assertFalse(hasattr(created, "customer_phone"))
        inserted_args = mock_exec.call_args.args[1]
        self.assertEqual(inserted_args[5], "09123456789")

    def test_track_enforces_phone_match_when_stored(self) -> None:
        fake_row = Row(
            values=(
                2,
                "FLX-XYZ789",
                "order",
                "chatgpt-plus",
                "چت‌جی‌پی‌تی پلاس",
                6069000.0,
                "09121112233",
                "secret@example.com",
                None,
                "processing",
                "2026-12-23 16:05:00",
            )
        )
        with patch("app.services.inquiry.execute", return_value=ResultSet(rows=[fake_row])):
            self.assertIsNone(InquiryService().track("FLX-XYZ789"))
            self.assertIsNone(InquiryService().track("FLX-XYZ789", "09129998877"))
            found = InquiryService().track("flx-xyz789", "+989121112233")
        self.assertIsNotNone(found)
        self.assertEqual(found.status, "processing")

    def test_track_allows_anonymous_order_by_code_only(self) -> None:
        fake_row = Row(
            values=(
                3,
                "FLX-ANON23",
                "order",
                "gemini-advanced",
                "جمینی",
                5700000.0,
                None,
                None,
                None,
                "pending",
                "2026-12-23 16:10:00",
            )
        )
        with patch("app.services.inquiry.execute", return_value=ResultSet(rows=[fake_row])):
            found = InquiryService().track("FLX-ANON23")
        self.assertIsNotNone(found)
        self.assertEqual(found.product_slug, "gemini-advanced")

    def test_list_for_phone_and_update_status(self) -> None:
        row = Row(
            values=(
                4,
                "FLX-UPD456",
                "request_tool",
                None,
                None,
                None,
                "09120001122",
                None,
                "Midjourney",
                "contacted",
                "2026-12-23 16:15:00",
            )
        )
        with patch("app.services.inquiry.execute", return_value=ResultSet(rows=[row])):
            items = InquiryService().list_for_phone("+989120001122")
            updated = InquiryService().update_status("flx-upd456", "contacted")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0].tracking_code, "FLX-UPD456")
        self.assertIsNotNone(updated)
        self.assertEqual(updated.status, "contacted")
        self.assertEqual(updated.note, "Midjourney")


if __name__ == "__main__":
    unittest.main()
