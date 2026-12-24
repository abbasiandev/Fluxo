# Price synchronization (USD-based)

Catalog prices are calculated purely from USD base prices
(`backend/scripts/usd_pricing.json`, optionally merged with a remote JSON map
via `USD_PRICE_SOURCE_URL`), multiplied by the live USD/USDT-to-Toman exchange
rate and `PRICE_MARKUP_PERCENT`, then rounded to the nearest 1,000 Toman.

## Configuration (`backend/.env`)

```env
PRICE_MARKUP_PERCENT=12.0
USD_TO_TOMAN_RATE=295000
USD_RATE_SOURCE_URL=https://apiv2.nobitex.ir/v3/orderbook/USDTIRT,https://api.tgju.org/v1/market/indicator/summary-table-data/price_dollar_rl
USD_PRICE_SOURCE_URL=
USD_AUTO_CHECK_INTERVAL_SECONDS=900
USD_AUTO_REFRESH_MIN_DELTA_TOMAN=500
ADMIN_SECRET=use-a-long-random-secret
```

When multiple comma-separated exchange-rate URLs are configured, the sync
service takes the **highest** valid rate across healthy sources to prevent
under-pricing.

## CLI usage

Run a dry-run preview first:

```bash
cd backend
python -m scripts.sync_prices
```

Apply updates to both the runtime catalog overrides table and transactional
product prices in the database:

```bash
python -m scripts.sync_prices --target both --apply
```

Optional flags:

- `--usd-rate <TOMAN>`: override the live exchange rate for this run.
- `--markup-percent <FLOAT>`: override the markup percentage.
- `--target {frontend,backend,both}`: choose which artifact/store to write.
- `--apply`: persist changes (without this flag, the command is a dry run).

## Runtime & admin panel

- The backend automatically checks the live exchange rate on startup and
  periodically on visits via `app/services/usd_auto_refresh.py` (single-flight
  background thread), refreshing prices only when the rate moves by at least
  `USD_AUTO_REFRESH_MIN_DELTA_TOMAN`.
- For manual refresh or per-product overrides from mobile/desktop, open:

```text
https://fluxo.ir/api/v1/admin/panel
```

Enter `ADMIN_SECRET` and tap `به‌روزرسانی قیمت‌ها`.
