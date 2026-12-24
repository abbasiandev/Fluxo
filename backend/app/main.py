from contextlib import asynccontextmanager
import logging
import time
import traceback

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.metrics import metrics_middleware, render_metrics
from app.schemas.schemas import TelemetryErrorIn
from app.services.telemetry import TelemetryService
from app.services.usd_auto_refresh import get_usd_refresh_status, maybe_trigger_usd_refresh
from app.telegram.handlers import handle_update

logger = logging.getLogger(__name__)


def _init_optional_sentry() -> None:
    dsn = (settings.sentry_dsn or "").strip()
    if not dsn:
        return
    try:
        import sentry_sdk

        sentry_sdk.init(
            dsn=dsn,
            traces_sample_rate=max(0.0, min(1.0, float(settings.sentry_traces_sample_rate))),
            send_default_pii=False,
        )
        logger.info("Sentry error tracking initialized")
    except Exception:
        logger.exception("Failed to initialize Sentry; continuing without it")


_init_optional_sentry()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    maybe_trigger_usd_refresh(reason="startup", force=True)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    docs_url="/docs" if settings.debug else None,
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.metrics_enabled:
    app.middleware("http")(metrics_middleware)


@app.middleware("http")
async def crash_capture_middleware(request: Request, call_next):
    started = time.perf_counter()
    try:
        response = await call_next(request)
        elapsed_ms = int(round((time.perf_counter() - started) * 1000))
        response.headers["X-Backend-Ms"] = str(elapsed_ms)
        return response
    except Exception as exc:
        try:
            tb = traceback.format_exc()[-1500:]
            TelemetryService().record_error(
                TelemetryErrorIn(
                    source="backend_500",
                    route=request.url.path[:180],
                    message=f"{type(exc).__name__}: {exc}"[:480],
                    stack=tb,
                    device="server",
                )
            )
        except Exception:
            pass
        raise


app.include_router(api_router)


if settings.enable_webhook:

    @app.post("/webhook")
    def telegram_webhook(update: dict):
        handle_update(update)
        return {"ok": True}


@app.get("/")
def root():
    return {"status": "ok", "app": settings.app_name, "health": "/health", "api": "/api/v1"}


@app.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name, "usd_check": get_usd_refresh_status()}


if settings.metrics_enabled:

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        payload, content_type = render_metrics()
        return Response(content=payload, media_type=content_type)
