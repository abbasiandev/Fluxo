import unittest
from unittest.mock import patch

from pydantic import ValidationError

from app.db.client import ResultSet, Row
from app.schemas.schemas import ReviewCreate
from app.services.review import ReviewService, invalidate_review_cache


class ReviewServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        invalidate_review_cache()
    def test_review_validation(self) -> None:
        with self.assertRaises(ValidationError):
            ReviewCreate(product_slug="claude-pro", author_name="علی", rating=6, comment="عالی و بسیار سریع بود")
        with self.assertRaises(ValidationError):
            ReviewCreate(product_slug="claude-pro", author_name="علی", rating=5, comment="خوب")
        with self.assertRaises(ValidationError):
            ReviewCreate(product_slug="claude-pro", author_name=" ", rating=5, comment="تجربه بسیار خوبی بود")
        ok = ReviewCreate(
            product_slug=" Claude-Pro ",
            author_name=" مهدی ",
            rating=5,
            comment="  فعال‌سازی بسیار سریع و مطمئن انجام شد  ",
            tracking_code=" flx-abc234 ",
        )
        self.assertEqual(ok.product_slug, "claude-pro")
        self.assertEqual(ok.author_name, "مهدی")
        self.assertEqual(ok.tracking_code, "FLX-ABC234")

    def test_submit_marks_verified_purchase_only_on_matching_preorder(self) -> None:
        inserted_row = Row(
            values=(
                10,
                "claude-pro",
                "مهدی",
                5,
                "فعال‌سازی سریع بود",
                "FLX-ABC234",
                1,
                "pending",
                None,
                "2026-12-23 17:00:00",
            )
        )
        with patch(
            "app.services.review.execute",
            side_effect=[
                ResultSet(rows=[Row(values=("claude-pro",))]),
                ResultSet(rows=[inserted_row]),
            ],
        ) as mock_exec:
            out = ReviewService().submit(
                ReviewCreate(
                    product_slug="claude-pro",
                    author_name="مهدی",
                    rating=5,
                    comment="فعال‌سازی سریع بود",
                    tracking_code="FLX-ABC234",
                )
            )
        self.assertTrue(out.is_verified_purchase)
        self.assertFalse(hasattr(out, "tracking_code"))
        self.assertEqual(mock_exec.call_args_list[1].args[1][5], 1)

        mismatch_row = Row(
            values=(11, "claude-pro", "رضا", 4, "خوب بود و به موقع رسید", "FLX-OTHER1", 0, "pending", None, "2026-12-23 17:01:00")
        )
        with patch(
            "app.services.review.execute",
            side_effect=[
                ResultSet(rows=[Row(values=("chatgpt-plus",))]),
                ResultSet(rows=[mismatch_row]),
            ],
        ) as mock_exec:
            out2 = ReviewService().submit(
                ReviewCreate(
                    product_slug="claude-pro",
                    author_name="رضا",
                    rating=4,
                    comment="خوب بود و به موقع رسید",
                    tracking_code="FLX-OTHER1",
                )
            )
        self.assertFalse(out2.is_verified_purchase)
        self.assertEqual(mock_exec.call_args_list[1].args[1][5], 0)

    def test_list_approved_average_calculation(self) -> None:
        invalidate_review_cache()
        with patch("app.services.review.execute", return_value=ResultSet(rows=[])):
            empty = ReviewService().list_approved("claude-pro")
        self.assertEqual(empty.count, 0)
        self.assertEqual(empty.average_rating, 0.0)

        invalidate_review_cache()
        rows = [
            Row(values=(1, "claude-pro", "علی", 5, "بسیار عالی و دقیق", None, 1, "approved", "ممنون!", "2026-12-23 17:00:00")),
            Row(values=(2, "claude-pro", "سارا", 4, "تحویل سریع انجام شد", None, 0, "approved", None, "2026-12-23 17:05:00")),
        ]
        with patch("app.services.review.execute", return_value=ResultSet(rows=rows)):
            res = ReviewService().list_approved("claude-pro")
        self.assertEqual(res.count, 2)
        self.assertEqual(res.average_rating, 4.5)
        self.assertEqual(res.reviews[0].admin_reply, "ممنون!")

    def test_moderate_and_delete(self) -> None:
        row = Row(values=(5, "cursor-pro", "نگین", 5, "کیفیت عالی و قانونی", None, 1, "approved", "سپاس از اعتماد شما", "2026-12-23 17:10:00"))
        with patch("app.services.review.execute", return_value=ResultSet(rows=[row])):
            mod = ReviewService().moderate(5, "approved", "سپاس از اعتماد شما")
        self.assertIsNotNone(mod)
        self.assertEqual(mod.status, "approved")
        self.assertEqual(mod.admin_reply, "سپاس از اعتماد شما")

        with patch("app.services.review.execute", return_value=ResultSet(rows=[Row(values=(5,))])):
            self.assertTrue(ReviewService().delete(5))
        with patch("app.services.review.execute", return_value=ResultSet(rows=[])):
            self.assertFalse(ReviewService().delete(999))


if __name__ == "__main__":
    unittest.main()
