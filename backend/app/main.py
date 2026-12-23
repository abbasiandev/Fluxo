from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.services.usd_auto_refresh import get_usd_refresh_status, maybe_trigger_usd_refresh
from app.telegram.handlers import handle_update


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

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
