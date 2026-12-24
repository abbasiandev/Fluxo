from fastapi import APIRouter

from app.api.v1.endpoints.admin import router as admin_router
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.inquiries import router as inquiries_router
from app.api.v1.endpoints.orders import router as orders_router
from app.api.v1.endpoints.payments import router as payments_router
from app.api.v1.endpoints.products import router as products_router
from app.api.v1.endpoints.reviews import router as reviews_router
from app.api.v1.endpoints.telemetry import router as telemetry_router
from app.api.v1.endpoints.tickets import router as tickets_router
from app.api.v1.endpoints.users import router as users_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth_router)
api_router.include_router(products_router)
api_router.include_router(orders_router)
api_router.include_router(payments_router)
api_router.include_router(inquiries_router)
api_router.include_router(reviews_router)
api_router.include_router(telemetry_router)
api_router.include_router(tickets_router)
api_router.include_router(users_router)
api_router.include_router(admin_router)
