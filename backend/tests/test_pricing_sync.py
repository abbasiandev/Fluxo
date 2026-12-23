import unittest
from unittest.mock import patch

import httpx

from scripts.sync_prices import (
    PriceRecord,
    _extract_usd_rate_from_payload,
    apply_markup,
    build_usd_fallback_matches,
    fetch_daily_usd_rate,
    load_catalog,
    load_usd_pricing_map,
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
        self.assertTrue(all(value > 0 for value in usd_map.values()))

    def test_extract_usd_rate_converts_rial_to_toman(self) -> None:
        tgju_payload = {"data": [["2,895,000", "2,881,000", "2,909,000"]]}
        self.assertEqual(_extract_usd_rate_from_payload(tgju_payload), 289_500)

    def test_fetch_daily_usd_rate_falls_back_on_error(self) -> None:
        with patch("scripts.sync_prices.httpx.Client.get", side_effect=httpx.ConnectError("offline")):
            rate, source = fetch_daily_usd_rate("https://example.invalid/usd", fallback_rate=289_000)
        self.assertEqual(rate, 289_000)
        self.assertEqual(source, "configured")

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

    def test_sync_catalog_prices_applies_markup_and_publishes_full_catalog(self) -> None:
        catalog = load_catalog()
        fake_source = [
            PriceRecord(name="خرید اکانت ChatGPT Plus", price=5_000_000, name_en="ChatGPT Plus", slug="chatgpt-plus"),
        ]
        fake_db = [
            (19, PriceRecord(name="خرید اشتراک و اکانت ChatGpt Plus", price=5_399_000)),
        ]
        written_overrides = []
        updated_db = []

        with patch("scripts.sync_prices.fetch_daily_usd_rate", return_value=(289_000, "live")), \
             patch("scripts.sync_prices.fetch_source_records", return_value=fake_source), \
             patch("scripts.sync_prices.write_database_overrides", side_effect=lambda m: written_overrides.extend(m)), \
             patch("scripts.sync_prices.load_database_records", return_value=fake_db), \
             patch("scripts.sync_prices.apply_database_matches", side_effect=lambda m: updated_db.extend(m) or len(m)):
            res = sync_catalog_prices(
                source_url="https://example.invalid",
                paths=["/"],
                markup_percent=5.0,
                usd_rate_source_url="https://example.invalid/usd",
                fallback_usd_rate=289_000,
            )

        self.assertEqual(res["matched"], 1)
        self.assertEqual(res["usd_priced"], len(catalog) - 1)
        self.assertEqual(res["total_published"], len(catalog))
        self.assertEqual(res["usd_rate"], 289_000)
        self.assertEqual(res["usd_rate_source"], "live")
        self.assertEqual(res["markup_percent"], 5.0)
        self.assertEqual(res["backend_products_updated"], 1)

        override_map = {m.catalog.slug: m.source.price for m in written_overrides}
        self.assertEqual(override_map["chatgpt-plus"], 5_250_000)
        self.assertEqual(override_map["claude-pro"], 6_069_000)
        self.assertEqual(updated_db[0].source.price, 5_250_000)


if __name__ == "__main__":
    unittest.main()
