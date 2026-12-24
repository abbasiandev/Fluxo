import time
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.v1.endpoints import users as users_endpoint
from app.core.config import settings
from app.core.deps import get_current_user_id
from app.main import app
from app.schemas.schemas import SlowResourceIn, TelemetryErrorIn, TelemetryVitalsIn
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
        app.dependency_overrides.clear()
        reset_telemetry_memory_for_tests()
        refresh_mod.reset_usd_refresh_state_for_tests()

    def test_visitor_hash_does_not_leak_ip_and_route_normalizes(self) -> None:
        h = hash_visitor("185.10.20.30", "Mobile Safari", "2026-12-24")
        self.assertEqual(len(h), 24)
        self.assertNotIn("185.10.20.30", h)
        self.assertEqual(normalize_route("/products/chatgpt-plus/?foo=1"), "/products/[slug]")
        self.assertEqual(normalize_route("/blog/some-article#top"), "/blog/[slug]")
        self.assertEqual(normalize_route("/api/v1/tickets/mine"), "/api/v1/tickets/mine")
        self.assertEqual(normalize_route("/api/v1/tickets/TKT-ABC123/reply"), "/api/v1/tickets/{code}/reply")
        self.assertEqual(normalize_route("/api/v1/orders/42"), "/api/v1/orders/{id}")
        self.assertEqual(normalize_route("/"), "/")

    def test_memory_fallback_tracks_waterfall_resources_diagnosis_and_errors(self) -> None:
        svc = TelemetryService()
        svc.record_pageview("/", "1.1.1.1", "iPhone", persist_async=False)
        svc.record_pageview("/products/chatgpt-plus", "1.1.1.1", "iPhone", persist_async=False)
        svc.record_pageview("/", "2.2.2.2", "Desktop", persist_async=False)

        svc.record_vitals(
            TelemetryVitalsIn(
                route="/account",
                is_mobile=True,
                device="mobile/Android/392px",
                connection_type="3g",
                protocol="h2",
                nav_type="navigate",
                rtt_ms=250,
                downlink_mbps=1.4,
                transfer_kb=180,
                redirect_ms=320,
                sw_ms=15,
                dns_ms=120,
                tcp_ms=240,
                tls_ms=260,
                server_wait_ms=4200,
                download_ms=80,
                dom_parse_ms=190,
                ttfb_ms=5140,
                fcp_ms=5320,
                lcp_ms=5400,
                load_total_ms=7200,
                prices_api_ms=0,
                slow_resources=[
                    SlowResourceIn(
                        name="trustseal.enamad.ir/logo.aspx",
                        initiator="img",
                        duration_ms=4800,
                        wait_ms=4750,
                        size_kb=18,
                    ),
                    SlowResourceIn(
                        name="/_next/static/css/main.css",
                        initiator="link",
                        duration_ms=850,
                        wait_ms=420,
                        size_kb=32,
                    ),
                ],
            ),
            persist_async=False,
        )
        svc.record_vitals(
            TelemetryVitalsIn(
                route="/products/chatgpt-plus",
                is_mobile=False,
                device="desktop/macOS/1440px",
                connection_type="4g",
                protocol="h2",
                dns_ms=20,
                tcp_ms=50,
                tls_ms=60,
                server_wait_ms=310,
                download_ms=15,
                ttfb_ms=440,
                fcp_ms=560,
                lcp_ms=900,
                load_total_ms=1100,
                prices_api_ms=0,
            ),
            persist_async=False,
        )

        err = TelemetryErrorIn(
            source="frontend_api",
            route="/api/v1/tickets/mine",
            message="GET Request timeout after 6002ms (limit 6000ms)",
            device="mobile/Android/392px",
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
        self.assertEqual(summary["errors"][0]["route"], "/api/v1/tickets/mine")
        self.assertEqual(summary["vitals"]["overall"]["samples"], 2)
        self.assertEqual(summary["vitals"]["mobile"]["server_wait_ms"]["avg"], 4200)
        self.assertEqual(summary["vitals"]["mobile"]["tcp_tls_ms"]["avg"], 500)
        self.assertEqual(summary["vitals"]["desktop"]["ttfb_ms"]["avg"], 440)
        self.assertEqual(len(summary["top_slow_resources"]), 2)
        self.assertEqual(summary["top_slow_resources"][0]["name"], "trustseal.enamad.ir/logo.aspx")
        self.assertEqual(len(summary["recent_traces"]), 2)
        self.assertTrue(len(summary["diagnosis"]) >= 2)

    def test_beacon_admin_panel_dashboard_and_backend_ms_header(self) -> None:
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertIn("X-Backend-Ms", health.headers)

        resp = self.client.post(
            "/api/v1/telemetry/beacon",
            content='{"kind":"pageview","route":"/"}',
            headers={"Content-Type": "text/plain"},
        )
        self.assertEqual(resp.status_code, 204)

        resp_panel = self.client.get("/api/v1/admin/panel")
        self.assertEqual(resp_panel.status_code, 200)
        self.assertIn("کرش ریپورتر، سرعت و بازدید", resp_panel.text)
        self.assertIn("تشخیص خودکار گلوگاه سرعت", resp_panel.text)
        self.assertIn("Top Slowest Resources", resp_panel.text)

        app.dependency_overrides[get_current_user_id] = lambda: 12345
        with (
            patch.object(users_endpoint, "OrderService") as mock_ord,
            patch.object(users_endpoint, "InquiryService") as mock_inq,
            patch.object(users_endpoint, "TicketService") as mock_tkt,
        ):
            mock_ord.return_value.list_for_user.return_value = []
            mock_inq.return_value.list_for_telegram_id.return_value = []
            mock_tkt.return_value.list_for_telegram_id.return_value = []
            dash = self.client.get("/api/v1/users/me/dashboard")
            self.assertEqual(dash.status_code, 200)
            self.assertEqual(dash.json(), {"orders": [], "inquiries": [], "tickets": []})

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
