import unittest
from unittest.mock import patch

from fastapi import HTTPException

from pydantic import ValidationError

from app.core.config import settings
from app.db.client import ResultSet, Row
from app.schemas.schemas import AdminInquiryOut, PaymentRequestIn
from app.services.coupon import CouponService
from app.services.payment import ZarinpalService
from app.services.renewal import RenewalService, infer_duration_days


class FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload
        self.content = b"{}"

    def json(self):
        return self._payload


class Phase3ServiceTests(unittest.TestCase):
    def test_coupon_percent_with_max_cap_and_guards(self) -> None:
        row = Row(values=("SAVE10", "percent", 10.0, 200000.0, 500000.0, 5, 1, None, 1, "2026-12-23 17:00:00"))
        with patch("app.services.coupon.execute", return_value=ResultSet(rows=[row])):
            res = CouponService().validate("save10", 3_000_000)
            low = CouponService().validate("save10", 300_000)
        self.assertTrue(res.valid)
        self.assertEqual(res.discount_toman, 200_000)
        self.assertEqual(res.final_amount, 2_800_000)
        self.assertFalse(low.valid)

        expired = Row(values=("OLD", "fixed", 50000.0, None, 0.0, None, 0, "2020-01-01T00:00:00+00:00", 1, "2020-01-01"))
        with patch("app.services.coupon.execute", return_value=ResultSet(rows=[expired])):
            self.assertFalse(CouponService().validate("OLD", 1_000_000).valid)

        exhausted = Row(values=("FULL", "percent", 5.0, None, 0.0, 2, 2, None, 1, "2026-12-23"))
        with patch("app.services.coupon.execute", return_value=ResultSet(rows=[exhausted])):
            self.assertFalse(CouponService().validate("FULL", 1_000_000).valid)

    def test_payment_request_requires_valid_activation_email(self) -> None:
        for bad_email in ("", "   ", "not-an-email", "a@b", "test@domain..com", "کاربر@gmail.com"):
            with self.subTest(email=bad_email):
                with self.assertRaises(ValidationError):
                    PaymentRequestIn(
                        product_slug="claude-pro",
                        product_name="Claude Pro",
                        amount_toman=6_000_000,
                        customer_phone="09123456789",
                        activation_email=bad_email,
                    )

    def test_catalog_payment_amounts(self):
        from app.services.payment import catalog_amount
        prices = {"cursor-pro": 1_000_000, "chatgpt-plus": 2_000_000}
        self.assertEqual(catalog_amount("bundle-developer", None, prices), 2_910_000)
        self.assertEqual(catalog_amount("cursor-pro", "۳ ماهه (ثبات نرخ دلار)", prices), 2_940_000)
        self.assertEqual(catalog_amount("cursor-pro", "۶ ماهه (حرفه‌ای)", prices), 5_820_000)
        for slug, label in [("unknown", None), ("bundle-video", None), ("cursor-pro", "bad")]:
            with self.assertRaises(HTTPException):
                catalog_amount(slug, label, prices)

    def test_price_change_stops_before_order(self):
        with (
            patch.object(settings, "zarinpal_merchant_id", "test"),
            patch("app.services.payment.ensure_live_catalog_prices", return_value=({"cursor-pro": 2_000_000},)),
            patch("app.services.payment.InquiryService.create") as create,
            self.assertRaises(HTTPException) as exc,
        ):
            ZarinpalService().request_payment(PaymentRequestIn(
                product_slug="cursor-pro", product_name="Cursor", amount_toman=1_000_000,
                customer_phone="09123456789", activation_email="buyer@example.com",
            ))
        self.assertEqual(exc.exception.status_code, 409)
        create.assert_not_called()

    def test_zarinpal_disabled_raises_503(self) -> None:
        with patch.object(settings, "zarinpal_merchant_id", ""):
            with self.assertRaises(HTTPException) as ctx:
                ZarinpalService().request_payment(
                    PaymentRequestIn(
                        product_slug="claude-pro",
                        product_name="Claude Pro",
                        amount_toman=6_000_000,
                        customer_phone="09123456789",
                        activation_email="buyer@gmail.com",
                    )
                )
        self.assertEqual(ctx.exception.status_code, 503)

    def test_zarinpal_request_and_verify_callback(self) -> None:
        inquiry_row = Row(
            values=(1, "FLX-PAY123", "order", "claude-pro", "Claude Pro", 5_400_000.0, "09123456789", "buyer@gmail.com", None, "pending", "2026-12-23")
        )
        coupon_row = Row(values=("WELCOME10", "percent", 10.0, None, 0.0, None, 0, None, 1, "2026-12-23"))
        with (
            patch.object(settings, "zarinpal_merchant_id", "00000000-0000-0000-0000-000000000000"),
            patch.object(settings, "zarinpal_sandbox", True),
            patch("app.services.payment.ensure_live_catalog_prices", return_value=({"claude-pro": 6_000_000},)),
            patch("app.services.coupon.execute", return_value=ResultSet(rows=[coupon_row])),
            patch("app.services.inquiry.generate_tracking_code", return_value="FLX-PAY123"),
            patch("app.services.inquiry.execute", return_value=ResultSet(rows=[inquiry_row])),
            patch("app.services.payment.execute", return_value=ResultSet(rows=[])),
            patch(
                "app.services.payment.httpx.Client.post",
                return_value=FakeResponse(200, {"data": {"code": 100, "authority": "S0000001"}}),
            ) as mock_req_post,
        ):
            out = ZarinpalService().request_payment(
                PaymentRequestIn(
                    product_slug="claude-pro",
                    product_name="Claude Pro",
                    amount_toman=6_000_000,
                    customer_phone="09123456789",
                    activation_email="  Buyer@Gmail.COM ",
                    coupon_code="WELCOME10",
                )
            )
        self.assertEqual(out.discount_toman, 600_000)
        self.assertEqual(out.final_amount, 5_400_000)
        self.assertIn("sandbox.zarinpal.com/pg/StartPay/S0000001", out.payment_url)
        req_kwargs = mock_req_post.call_args.kwargs
        self.assertEqual(req_kwargs["json"]["currency"], "IRR")
        self.assertEqual(req_kwargs["json"]["amount"], 54_000_000)
        self.assertEqual(
            req_kwargs["json"]["metadata"],
            {"mobile": "09123456789", "order_id": "FLX-PAY123", "email": "buyer@gmail.com"},
        )
        self.assertEqual(req_kwargs["headers"]["Accept"], "application/json")

        pay_row = Row(values=("FLX-PAY123", 5_400_000.0, "WELCOME10", "initiated", None))
        with (
            patch.object(settings, "zarinpal_merchant_id", "00000000-0000-0000-0000-000000000000"),
            patch("app.services.payment.execute", return_value=ResultSet(rows=[pay_row])),
            patch("app.services.coupon.execute", return_value=ResultSet(rows=[])) as mock_coupon_inc,
            patch(
                "app.services.payment.httpx.Client.post",
                return_value=FakeResponse(200, {"data": {"code": 100, "ref_id": 998877, "card_pan": "6037****1234"}}),
            ) as mock_verify_post,
        ):
            verified = ZarinpalService().verify_callback("S0000001", "OK")
        self.assertTrue(verified["ok"])
        self.assertEqual(verified["ref_id"], "998877")
        self.assertEqual(mock_verify_post.call_args.kwargs["json"]["amount"], 54_000_000)
        self.assertEqual(mock_verify_post.call_args.kwargs["headers"]["Accept"], "application/json")
        mock_coupon_inc.assert_called_once()

        # Cancelled callback skips remote verify
        with patch("app.services.payment.execute", return_value=ResultSet(rows=[pay_row])):
            cancelled = ZarinpalService().verify_callback("S0000001", "NOK")
        self.assertFalse(cancelled["ok"])
        self.assertEqual(cancelled["reason"], "cancelled")

    def test_renewal_duration_inference_and_dispatch(self) -> None:
        self.assertEqual(infer_duration_days("Claude Pro — ۳ ماهه"), 90)
        self.assertEqual(infer_duration_days("ChatGPT Plus 6m"), 180)
        self.assertEqual(infer_duration_days("Duolingo ۱ سال"), 365)
        self.assertEqual(infer_duration_days("Spotify"), 30)

        due_row = Row(values=(7, "FLX-REN123", "claude-pro", "Claude Pro", "09123456789", 30, "2026-11-26", "2026-12-26", None, "active"))
        with (
            patch.object(settings, "sms_ir_renewal_template_id", 0),
            patch("app.services.renewal.execute", return_value=ResultSet(rows=[due_row])),
        ):
            skipped = RenewalService().dispatch_due(dry_run=False)
        self.assertEqual(skipped.due_count, 1)
        self.assertEqual(skipped.sent_count, 0)
        self.assertIsNotNone(skipped.skipped_reason)

        with (
            patch.object(settings, "sms_ir_api_key", "key"),
            patch.object(settings, "sms_ir_renewal_template_id", 12345),
            patch("app.services.renewal.execute", return_value=ResultSet(rows=[due_row])),
            patch("app.services.renewal.httpx.Client.post", return_value=FakeResponse(200, {"status": 1})),
        ):
            sent = RenewalService().dispatch_due(dry_run=False)
        self.assertEqual(sent.sent_count, 1)

        inq = AdminInquiryOut(
            id=1,
            tracking_code="FLX-REN999",
            kind="order",
            product_slug="cursor-pro",
            product_name="Cursor Pro — ۳ ماهه",
            quoted_price=15_000_000,
            status="completed",
            created_at="2026-12-23",
            customer_phone="09121112233",
        )
        with patch("app.services.renewal.execute", return_value=ResultSet(rows=[due_row])) as mock_exec:
            RenewalService().schedule_from_inquiry(inq)
        self.assertEqual(mock_exec.call_args.args[1][4], 90)


if __name__ == "__main__":
    unittest.main()
