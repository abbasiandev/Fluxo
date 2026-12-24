import unittest
from unittest.mock import patch

import httpx

from scripts.sync_prices import (
    PriceRecord,
    _extract_usd_rate_from_payload,
    apply_markup,
    build_usd_fallback_matches,
    calculate_zarinpal_fee,
    ceil_toman,
    compute_final_toman_price,
    fetch_daily_usd_rate,
    fetch_usd_pricing_map,
    load_catalog,
    load_usd_pricing_map,
    resolve_product_markup_percent,
    sync_catalog_prices,
)


class PricingSyncTests(unittest.TestCase):
    def test_apply_markup_rounds_to_nearest_1000(self) -> None:
        self.assertEqual(apply_markup(2_000_000, 5.0), 2_100_000)
        self.assertEqual(apply_markup(5_780_000, 5.0), 6_069_000)
        self.assertEqual(apply_markup(0, 5.0), 0)

    def test_usd_pricing_map_covers_all_catalog_slugs(self) -> None:
        catalog = load_catalog()
        usd_map = load_usd_pricing_map()
        missing = [item.slug for item in catalog if item.slug not in usd_map]
        self.assertEqual(missing, [], f"Missing slugs in usd_pricing.json: {missing}")
        self.assertTrue(all(value >= 4.99 for value in usd_map.values()))

    def test_zarinpal_fee_and_zero_loss_formula(self) -> None:
        self.assertEqual(calculate_zarinpal_fee(0), 0)
        self.assertEqual(calculate_zarinpal_fee(1_000_000), 5_500)
        self.assertEqual(calculate_zarinpal_fee(3_000_000), 15_500)
        self.assertEqual(calculate_zarinpal_fee(10_000_000), 16_000)
        self.assertEqual(ceil_toman(6_066_100), 6_067_000)
        # 20 * 288,900 * 1.18 = 6,818,040 -> fee 16,000 -> 6,834,040 -> ceil 6,835,000
        self.assertEqual(compute_final_toman_price(20.0, 288_900, 18.0), 6_835_000)

    def test_tiered_competitive_markup_rules(self) -> None:
        self.assertEqual(resolve_product_markup_percent("chatgpt-plus", 20.0), 9.5)
        self.assertEqual(resolve_product_markup_percent("cursor-pro", 20.0), 9.5)
        self.assertEqual(resolve_product_markup_percent("gemini-advanced", 19.99), 9.5)
        self.assertEqual(resolve_product_markup_percent("grok-ai", 30.0), 9.5)
        self.assertEqual(resolve_product_markup_percent("coursera-plus", 59.0), 9.5)
        self.assertEqual(resolve_product_markup_percent("suno-ai-pro", 10.0), 11.5)
        self.assertEqual(resolve_product_markup_percent("canva-pro", 15.0), 11.5)
        self.assertEqual(resolve_product_markup_percent("inshot-pro", 4.99), 14.0)
        self.assertEqual(resolve_product_markup_percent("chatgpt-plus", 20.0, override_markup=5.0), 5.0)

    def test_extract_usd_rate_converts_rial_to_toman(self) -> None:
        tgju_payload = {"data": [["2,895,000", "2,881,000", "2,909,000"]]}
        self.assertEqual(_extract_usd_rate_from_payload(tgju_payload), 289_500)

        nobitex_payload = {"lastTradePrice": "2912000", "asks": [["2912010", "38.84"]]}
        self.assertEqual(_extract_usd_rate_from_payload(nobitex_payload), 291_201)

        wallex_payload = {"result": {"symbols": {"USDTTMN": {"stats": {"lastPrice": "291081.0000"}}}}}
        self.assertEqual(_extract_usd_rate_from_payload(wallex_payload), 291_081)

    def test_fetch_daily_usd_rate_multi_source_returns_max_and_survives_partial_failure(self) -> None:
        class FakeResp:
            def __init__(self, data):
                self._data = data
            def raise_for_status(self): pass
            def json(self): return self._data

        def fake_get(url):
            if "nobitex" in url:
                return FakeResp({"asks": [["2912010", "10.0"]]})
            if "tgju" in url:
                return FakeResp({"data": [["2,889,000"]]})
            raise httpx.ConnectError("down")

        with patch("scripts.sync_prices.httpx.Client.get", side_effect=fake_get):
            rate, source = fetch_daily_usd_rate(
                "https://bad.invalid/fx,https://nobitex.invalid/v3,https://tgju.invalid/usd",
                fallback_rate=295_000,
            )
        self.assertEqual(rate, 291_201)
        self.assertEqual(source, "live")

    def test_fetch_daily_usd_rate_falls_back_on_error(self) -> None:
        with patch("scripts.sync_prices.httpx.Client.get", side_effect=httpx.ConnectError("offline")):
            rate, source = fetch_daily_usd_rate("https://example.invalid/usd", fallback_rate=289_000)
        self.assertEqual(rate, 289_000)
        self.assertEqual(source, "configured")

    def test_fetch_usd_pricing_map_merges_remote_and_falls_back(self) -> None:
        class FakeResp:
            def raise_for_status(self): pass
            def json(self): return {"prices": {"chatgpt-plus": 21.0, "bad": -5}}

        with patch("scripts.sync_prices.httpx.Client.get", return_value=FakeResp()):
            merged, src = fetch_usd_pricing_map("https://example.invalid/usd-prices.json")
        self.assertEqual(src, "remote")
        self.assertEqual(merged["chatgpt-plus"], 21.0)
        self.assertIn("cursor-pro", merged)

        with patch("scripts.sync_prices.httpx.Client.get", side_effect=httpx.ConnectError("offline")):
            fallback_map, src = fetch_usd_pricing_map("https://example.invalid/usd-prices.json")
        self.assertEqual(src, "local")
        self.assertEqual(fallback_map["chatgpt-plus"], 20.0)

    def test_build_usd_fallback_matches_fills_unmatched(self) -> None:
        catalog = load_catalog()
        fallback = build_usd_fallback_matches(
            catalog=catalog,
            existing_slugs={"chatgpt-plus"},
            usd_rate=289_000,
            markup_percent=5.0,
        )
        self.assertEqual(len(fallback), len(catalog) - 1)
        self.assertNotIn("chatgpt-plus", {m.catalog.slug for m in fallback})

    def test_sync_catalog_prices_usd_mode_prices_all_catalog_and_db(self) -> None:
        catalog = load_catalog()
        fake_db = [
            (19, PriceRecord(name="خرید اشتراک و اکانت ChatGpt5 و ChatGpt Plus ارزان (آنی)", price=5_399_000)),
            (44, PriceRecord(name="خرید اکانت Cursor Pro کرسر پرو روی ایمیل شما", price=4_599_000)),
        ]
        written_overrides = []
        updated_db = []

        with patch("scripts.sync_prices.fetch_daily_usd_rate", return_value=(288_900, "live")), \
             patch("scripts.sync_prices.write_database_overrides", side_effect=lambda m: written_overrides.extend(m)), \
             patch("scripts.sync_prices.load_database_records", return_value=fake_db), \
             patch("scripts.sync_prices.apply_database_matches", side_effect=lambda m: updated_db.extend(m) or len(m)):
            res = sync_catalog_prices(
                markup_percent=5.0,
                usd_rate_source_url="https://example.invalid/usd",
                fallback_usd_rate=289_000,
            )

        self.assertEqual(res["mode"], "usd")
        self.assertEqual(res["usd_price_source"], "local")
        self.assertEqual(res["total_published"], len(catalog))
        self.assertEqual(res["usd_rate"], 288_900)
        self.assertEqual(res["usd_rate_source"], "live")
        self.assertEqual(res["markup_percent"], 5.0)
        self.assertGreaterEqual(res["backend_products_updated"], 2)

        override_map = {m.catalog.slug: m.source.price for m in written_overrides}
        # 20 * 288,900 * 1.05 = 6,066,900 -> fee 16,000 -> 6,082,900 -> ceil 6,083,000
        self.assertEqual(override_map["chatgpt-plus"], 6_083_000)
        self.assertEqual(override_map["cursor-pro"], 6_083_000)
        # 10 * 288,900 * 1.05 = 3,033,450 -> fee 15,667 -> 3,049,117 -> ceil 3,050,000
        self.assertEqual(override_map["suno-ai-pro"], 3_050_000)


if __name__ == "__main__":
    unittest.main()
