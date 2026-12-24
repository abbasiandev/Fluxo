from pathlib import Path
from urllib.parse import urlparse

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
_ENV_FILE = _BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Telegram
    # Telegram is optional until bot/webhook features are enabled.
    bot_token: str = ""
    telegram_bot_username: str = ""
    webhook_url: str = ""
    enable_webhook: bool = False  # True = bot /start replies; Mini App works without it

    # JWT
    secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7 days

    # Turso
    turso_url: str
    turso_auth_token: str

    # App
    app_name: str = "Fluxo"
    frontend_url: str
    debug: bool = False
    admin_secret: str = ""

    # USD-based dynamic catalog pricing (3-tier competitive markup + Zarinpal gateway fee).
    price_use_tiered_strategy: bool = True
    price_markup_percent: float = 11.5
    zarinpal_fee_percent: float = 0.5
    zarinpal_fee_fixed_toman: int = 500
    zarinpal_fee_cap_toman: int = 16000
    usd_to_toman_rate: int = 295000
    usd_rate_source_url: str = (
        "https://apiv2.nobitex.ir/v3/orderbook/USDTIRT,"
        "https://api.tgju.org/v1/market/indicator/summary-table-data/price_dollar_rl"
    )
    usd_price_source_url: str = ""
    usd_auto_check_interval_seconds: int = 30
    usd_auto_refresh_min_delta_toman: int = 100
    catalog_price_cache_ttl_seconds: int = 30

    # SMS.ir
    sms_ir_api_key: str = ""
    sms_ir_template_id: int = 0
    sms_ir_parameter_name: str = "Code"
    sms_ir_renewal_template_id: int = 0
    sms_ir_renewal_param_name: str = "Product"

    # Online payment (Zarinpal v4) — activates automatically once merchant ID is set.
    zarinpal_merchant_id: str = ""
    zarinpal_sandbox: bool = False

    # Observability (Prometheus metrics + optional Sentry Cloud DSN)
    metrics_enabled: bool = True
    sentry_dsn: str = ""
    sentry_traces_sample_rate: float = 0.1

    @property
    def cors_origins(self) -> list[str]:
        """Browser Origin has no path — include scheme+host from frontend_url."""
        parsed = urlparse(self.frontend_url)
        site_origin = f"{parsed.scheme}://{parsed.netloc}"
        origins = {
            site_origin,
            self.frontend_url.rstrip("/"),
            "https://web.telegram.org",
        }
        if self.debug:
            origins.update({
                "http://localhost:3000",
                "http://127.0.0.1:3000",
            })
        return list(origins)


settings = Settings()
