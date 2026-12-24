from concurrent.futures import ThreadPoolExecutor
import logging

from fastapi import APIRouter, Depends, status

from app.core.deps import get_current_user_id
from app.db.client import execute
from app.schemas.schemas import AccountDashboardOut, TopupCreate, TopupOut, UserOut
from app.services.inquiry import InquiryService
from app.services.order import OrderService
from app.services.ticket import TicketService
from app.services.user import UserService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def get_profile(telegram_id: int = Depends(get_current_user_id)):
    return UserService().get_by_telegram_id(telegram_id)


@router.get("/me/dashboard", response_model=AccountDashboardOut)
def get_account_dashboard(telegram_id: int = Depends(get_current_user_id)):
    """Fetch orders, inquiries, and tickets concurrently in one HTTP round-trip."""
    def safe_call(fn):
        try:
            return fn(telegram_id)
        except Exception:
            logger.warning("Account dashboard sub-query failed", exc_info=True)
            return []

    with ThreadPoolExecutor(max_workers=3) as pool:
        f_orders = pool.submit(safe_call, OrderService().list_for_user)
        f_inquiries = pool.submit(safe_call, InquiryService().list_for_telegram_id)
        f_tickets = pool.submit(safe_call, TicketService().list_for_telegram_id)
        return AccountDashboardOut(
            orders=f_orders.result(),
            inquiries=f_inquiries.result(),
            tickets=f_tickets.result(),
        )


@router.get("/me/wallet")
def get_wallet(telegram_id: int = Depends(get_current_user_id)):
    return {"balance": UserService().get_wallet(telegram_id)}


@router.post("/me/topup", response_model=TopupOut, status_code=status.HTTP_201_CREATED)
def request_topup(body: TopupCreate, telegram_id: int = Depends(get_current_user_id)):
    user_rs = execute("SELECT id FROM users WHERE telegram_id=?", [telegram_id])
    user_id = user_rs.rows[0].values[0]
    rs = execute(
        """
        INSERT INTO topups (user_id, amount, method, status)
        VALUES (?, ?, ?, 'pending')
        RETURNING id, amount, method, status, created_at
        """,
        [user_id, body.amount, body.method],
    )
    row = rs.rows[0]
    cols = ["id", "amount", "method", "status", "created_at"]
    return TopupOut(**dict(zip(cols, row.values)))
