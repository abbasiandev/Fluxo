import time
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.schemas.schemas import TelemetryErrorIn, TelemetryVitalsIn
from app.services import usd_auto_refresh as refresh_mod
from app.services.telemetry import (
    TelemetryService,
    hash_visitor,
    normalize_route,
    reset_telemetry_memory_for_tests,
)


class TelemetryAndSwrTests(unittest.TestCase):
    def setUp(self) -> None:
        reset_telemetry_memory_for_tests()
        refresh_mod.reset_usd_refresh_state_for_tests()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        reset_telemetry_memory_for_tests()
        refresh_mod.reset_usd_refresh_state_for_tests()

    def test_visitor_hash_does_not_leak_ip_and_route_normalizes(self) -> None:
        h = hash_visitor("185.10.20.30", "Mobile Safari", "2026-12-24")
        self.assertEqual(len(h), 24)
        self.assertNotIn("185.10.20.30", h)
        self.assertEqual(normalize_route("/products/chatgpt-plus/?foo=1"), "/products/[slug]")
        self.assertEqual(normalize_route("/blog/some-article#top"), "/blog/[slug]")
        self.assertEqual(normalize_route("/"), "/")

    def test_memory_fallback_tracks_visits_vitals_and_deduplicates_errors(self) -> None:
        svc = TelemetryService()
        svc.record_pageview("/", "1.1.1.1", "iPhone", persist_async=False)
        svc.record_pageview("/products/chatgpt-plus", "1.1.1.1", "iPhone", persist_async=False)
        svc.record_pageview("/", "2.2.2.2", "Desktop", persist_async=False)

        svc.record_vitals(
            TelemetryVitalsIn(
                route="/",
                is_mobile=True,
                connection_type="3g",
                ttfb_ms=800,
                fcp_ms=1200,
                lcp_ms=2100,
                load_total_ms=2800,
                prices_api_ms=45,
            ),
            persist_async=False,
        )
        svc.record_vitals(
            TelemetryVitalsIn(
                route="/products/chatgpt-plus",
                is_mobile=False,
                connection_type="4g",
                ttfb_ms=300,
                fcp_ms=500,
                lcp_ms=900,
                load_total_ms=1100,
                prices_api_ms=0,
            ),
            persist_async=False,
        )

        err = TelemetryErrorIn(
            source="frontend_js",
            route="/products/chatgpt-plus",
            message="TypeError: x is undefined",
            stack="at foo.js:12",
            device="mobile/iOS/390px",
            connection_type="3g",
        )
        fp1 = svc.record_error(err, persist_async=False)
        fp2 = svc.record_error(err, persist_async=False)
        self.assertEqual(fp1, fp2)

        with patch("app.services.telemetry.execute", side_effect=RuntimeError("Turso down")):
            summary = svc.get_admin_summary(days=7)

        self.assertEqual(summary["source"], "memory_fallback")
        self.assertEqual(summary["today"]["unique_visitors"], 2)
        self.assertEqual(summary["today"]["pageviews"], 3)
        self.assertEqual(summary["total_error_groups"], 1)
        self.assertEqual(summary["total_error_events"], 2)
        self.assertEqual(summary["vitals"]["overall"]["samples"], 2)
        self.assertEqual(summary["vitals"]["mobile"]["ttfb_ms"]["avg"], 800)
        self.assertEqual(summary["vitals"]["desktop"]["ttfb_ms"]["avg"], 300)

    def test_beacon_and_admin_telemetry_endpoints(self) -> None:
        resp = self.client.post(
            "/api/v1/telemetry/beacon",
            content='{"kind":"pageview","route":"/"}',
            headers={"Content-Type": "text/plain"},
        )
        self.assertEqual(resp.status_code, 204)

        resp_panel = self.client.get("/api/v1/admin/panel")
        self.assertEqual(resp_panel.status_code, 200)
        self.assertIn("کرش ریپورتر، سرعت و بازدید", resp_panel.text)
        self.assertIn("/api/v1/admin/telemetry/summary", resp_panel.text)

        with patch.object(settings, "admin_secret", "secret-123"):
            unauth = self.client.get("/api/v1/admin/telemetry/summary", headers={"X-Admin-Key": "bad"})
            self.assertEqual(unauth.status_code, 401)
            with patch("app.services.telemetry.execute", side_effect=RuntimeError("offline")):
                ok = self.client.get("/api/v1/admin/telemetry/summary", headers={"X-Admin-Key": "secret-123"})
                self.assertEqual(ok.status_code, 200)
                self.assertEqual(ok.json()["source"], "memory_fallback")

    def test_swr_returns_warm_snapshot_immediately_without_blocking(self) -> None:
        refresh_mod._last_prices_snapshot = {"chatgpt-plus": 6400000.0}
        refresh_mod._last_checked_monotonic = time.monotonic() - 999.0
        refresh_mod._last_checked_at = "2026-12-24T17:00:00+00:00"
        refresh_mod._last_live_rate = 291000
        refresh_mod._last_rate_source = "live"

        def slow_fetch(**_kwargs):
            time.sleep(0.5)
            return 295000, "live"

        with (
            patch.object(settings, "usd_auto_check_interval_seconds", 30),
            patch("scripts.sync_prices.fetch_daily_usd_rate", side_effect=slow_fetch),
            patch("app.services.usd_auto_refresh._persist_matches_async"),
        ):
            t0 = time.monotonic()
            prices, _ts, rate, src = refresh_mod.ensure_live_catalog_prices()
            elapsed = time.monotonic() - t0

        self.assertLess(elapsed, 0.1)
        self.assertEqual(prices["chatgpt-plus"], 6400000.0)
        self.assertEqual(rate, 291000)
        self.assertEqual(src, "live")


if __name__ == "__main__":
    unittest.main()
