import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

from app.core.config import settings
from app.services import product as product_mod
from app.services import usd_auto_refresh as refresh_mod


def _wait_until_idle(timeout: float = 2.0) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if not refresh_mod.get_usd_refresh_status()["in_flight"]:
            return
        time.sleep(0.01)
    raise AssertionError("USD background refresh did not complete in time")


class UsdAutoRefreshTests(unittest.TestCase):
    def setUp(self) -> None:
        refresh_mod.reset_usd_refresh_state_for_tests()
        product_mod.invalidate_catalog_price_cache()

    def tearDown(self) -> None:
        refresh_mod.reset_usd_refresh_state_for_tests()
        product_mod.invalidate_catalog_price_cache()

    def test_single_flight_cooldown_triggers_only_one_fetch(self) -> None:
        fetch_calls = 0
        lock = threading.Lock()

        def fake_fetch(**_kwargs):
            nonlocal fetch_calls
            with lock:
                fetch_calls += 1
            time.sleep(0.05)
            return 288900, "live"

        # 20 * 288900 * 1.05 = 6,066,900 -> + 16,000 Zarinpal fee -> ceil 6,083,000
        with (
            patch.object(settings, "price_use_tiered_strategy", False),
            patch.object(settings, "price_markup_percent", 5.0),
            patch.object(settings, "usd_auto_check_interval_seconds", 900),
            patch.object(settings, "usd_auto_refresh_min_delta_toman", 500),
            patch("scripts.sync_prices.fetch_daily_usd_rate", side_effect=fake_fetch),
            patch("scripts.sync_prices.load_usd_pricing_map", return_value={"chatgpt-plus": 20.0}),
            patch("scripts.sync_prices.sync_catalog_prices") as mock_sync,
            patch.object(
                product_mod.ProductService,
                "list_catalog_price_overrides",
                return_value=({"chatgpt-plus": 6083000.0}, "2026-12-23"),
            ),
        ):
            with ThreadPoolExecutor(max_workers=10) as pool:
                launched = list(pool.map(lambda _: refresh_mod.maybe_trigger_usd_refresh("visit"), range(10)))
            _wait_until_idle()

        self.assertEqual(launched.count(True), 1)
        self.assertEqual(fetch_calls, 1)
        mock_sync.assert_not_called()
        self.assertEqual(refresh_mod.get_usd_refresh_status()["last_status"], "up_to_date")

    def test_unchanged_usd_rate_skips_sync(self) -> None:
        with (
            patch.object(settings, "price_use_tiered_strategy", False),
            patch.object(settings, "price_markup_percent", 5.0),
            patch.object(settings, "usd_auto_refresh_min_delta_toman", 500),
            patch("scripts.sync_prices.fetch_daily_usd_rate", return_value=(289000, "live")),
            patch("scripts.sync_prices.load_usd_pricing_map", return_value={"chatgpt-plus": 20.0}),
            patch("scripts.sync_prices.sync_catalog_prices") as mock_sync,
            patch.object(
                product_mod.ProductService,
                "list_catalog_price_overrides",
                return_value=({"chatgpt-plus": 6083000.0}, "2026-12-23"),
            ),
            patch.object(product_mod.ProductService, "list_active", return_value=[]),
            patch("app.db.client.run_migrations"),
        ):
            self.assertTrue(refresh_mod.maybe_trigger_usd_refresh("startup", force=True))
            _wait_until_idle()

        mock_sync.assert_not_called()
        self.assertEqual(refresh_mod.get_usd_refresh_status()["last_status"], "up_to_date")

    def test_changed_usd_rate_triggers_sync_and_invalidates_cache(self) -> None:
        with (
            patch.object(settings, "price_use_tiered_strategy", False),
            patch.object(settings, "price_markup_percent", 5.0),
            patch.object(settings, "usd_auto_refresh_min_delta_toman", 500),
            patch("scripts.sync_prices.fetch_daily_usd_rate", return_value=(295000, "live")),
            patch("scripts.sync_prices.load_usd_pricing_map", return_value={"chatgpt-plus": 20.0}),
            patch(
                "scripts.sync_prices.sync_catalog_prices",
                return_value={"total_published": 80, "usd_rate": 295000},
            ) as mock_sync,
            patch.object(
                product_mod.ProductService,
                "list_catalog_price_overrides",
                return_value=({"chatgpt-plus": 6067000.0}, "2026-12-23"),
            ),
            patch("app.services.usd_auto_refresh.invalidate_catalog_price_cache") as mock_invalidate,
        ):
            self.assertTrue(refresh_mod.maybe_trigger_usd_refresh("visit", force=True))
            _wait_until_idle()

        mock_sync.assert_called_once()
        mock_invalidate.assert_called_once()
        status = refresh_mod.get_usd_refresh_status()
        self.assertEqual(status["last_status"], "refreshed")
        self.assertEqual(status["last_synced_rate"], 295000)

    def test_ensure_live_catalog_prices_single_flight_and_admin_panel_clean(self) -> None:
        fetch_calls = 0
        lock = threading.Lock()

        def fake_fetch(**_kwargs):
            nonlocal fetch_calls
            with lock:
                fetch_calls += 1
            time.sleep(0.05)
            return 292000, "live"

        with (
            patch.object(settings, "price_use_tiered_strategy", True),
            patch.object(settings, "usd_auto_check_interval_seconds", 30),
            patch.object(settings, "usd_auto_refresh_min_delta_toman", 100),
            patch("scripts.sync_prices.fetch_daily_usd_rate", side_effect=fake_fetch),
            patch("app.services.usd_auto_refresh._persist_matches_async") as mock_persist,
        ):
            with ThreadPoolExecutor(max_workers=8) as pool:
                results = list(pool.map(lambda _: refresh_mod.ensure_live_catalog_prices(), range(8)))
            time.sleep(0.05)

        self.assertEqual(fetch_calls, 1)
        self.assertTrue(all(len(r[0]) == 73 and r[2] == 292000 and r[3] == "live" for r in results))
        # chatgpt-plus ($20, anchor 10.5%): 20 * 292,000 * 1.105 + 16,000 = 6,469,200 -> ceil 6,470,000
        self.assertEqual(results[0][0]["chatgpt-plus"], 6470000.0)
        # grok-ai ($30, anchor 10.5%): 30 * 292,000 * 1.105 + 16,000 = 9,695,800 -> ceil 9,696,000
        self.assertEqual(results[0][0]["grok-ai"], 9696000.0)
        # suno-ai-pro ($10, mid 11.5%): 10 * 292,000 * 1.115 = 3,255,800 + 16,000 = 3,271,800 -> ceil 3,272,000
        self.assertEqual(results[0][0]["suno-ai-pro"], 3272000.0)
        # inshot-pro ($4.99, small 14.0%): 4.99 * 292,000 * 1.14 = 1,661,071.2 + fee 8,805 = 1,669,876.2 -> ceil 1,670,000
        self.assertEqual(results[0][0]["inshot-pro"], 1670000.0)
        mock_persist.assert_called_once()

        from app.api.v1.endpoints.admin import _ADMIN_PANEL_HTML

        self.assertIn("پنل مدیریت و پشتیبانی فلوکسو", _ADMIN_PANEL_HTML)
        self.assertNotIn("مدیریت قیمت‌ها", _ADMIN_PANEL_HTML)
        self.assertNotIn("sync-btn", _ADMIN_PANEL_HTML)
        self.assertNotIn("products-list", _ADMIN_PANEL_HTML)


if __name__ == "__main__":
    unittest.main()
