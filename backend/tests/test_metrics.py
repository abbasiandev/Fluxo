import asyncio
import unittest

from app.core.metrics import (
    normalize_metric_path,
    record_otp_event,
    record_payment_event,
    record_usd_check,
    render_metrics,
)
from app.main import app


class MetricsTests(unittest.TestCase):
    def test_normalize_metric_path_bounds_cardinality(self) -> None:
        self.assertEqual(normalize_metric_path("/api/v1/products/42"), "/api/v1/products/{id}")
        self.assertEqual(normalize_metric_path("/api/v1/orders/99"), "/api/v1/orders/{id}")
        self.assertEqual(normalize_metric_path("/api/v1/reviews/claude-pro"), "/api/v1/reviews/{slug}")
        self.assertEqual(normalize_metric_path("/api/v1/admin/products/19"), "/api/v1/admin/products/{id}")
        self.assertEqual(normalize_metric_path("/api/v1/admin/inquiries/FLX-ABC123"), "/api/v1/admin/inquiries/{code}")
        self.assertEqual(normalize_metric_path("/api/v1/admin/reviews/7"), "/api/v1/admin/reviews/{id}")
        self.assertEqual(normalize_metric_path("/api/v1/admin/coupons/SAVE10"), "/api/v1/admin/coupons/{code}")
        self.assertEqual(normalize_metric_path("/api/v1/products/catalog-prices"), "/api/v1/products/catalog-prices")
        self.assertEqual(normalize_metric_path("/api/v1/unknown/foo/bar"), "/api/v1/other")
        self.assertEqual(normalize_metric_path("/random-bot-probe"), "/other")

    def test_business_metrics_and_endpoint_render(self) -> None:
        record_usd_check(291201)
        record_payment_event("requested")
        record_payment_event("paid")
        record_otp_event("sent")
        record_otp_event("verified")

        payload, content_type = render_metrics()
        text = payload.decode("utf-8")
        self.assertIn("text/plain", content_type)
        self.assertIn("fluxo_usd_live_rate_toman 291201.0", text)
        self.assertIn('fluxo_payments_total{stage="requested"}', text)
        self.assertIn('fluxo_payments_total{stage="paid"}', text)
        self.assertIn('fluxo_otp_events_total{outcome="sent"}', text)
        self.assertIn('fluxo_otp_events_total{outcome="verified"}', text)
        self.assertIn("fluxo_http_requests_total", text)
        self.assertIn("fluxo_http_request_duration_seconds", text)

        route_paths = {getattr(r, "path", "") for r in app.routes}
        self.assertIn("/metrics", route_paths)
        self.assertIn("/health", route_paths)


if __name__ == "__main__":
    unittest.main()
