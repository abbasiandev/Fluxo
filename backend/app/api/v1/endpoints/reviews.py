import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, HTTPException, Query, Request, Response, status

from app.schemas.schemas import ProductReviewsOut, ReviewCreate, ReviewPublicOut
from app.services.review import ReviewService

router = APIRouter(prefix="/reviews", tags=["reviews"])

_RATE_LIMIT_WINDOW_SECONDS = 600
_RATE_LIMIT_MAX_REQUESTS = 10
_RATE_LIMIT_LOCK = threading.Lock()
_submission_times: dict[str, deque[float]] = defaultdict(deque)


def _check_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    with _RATE_LIMIT_LOCK:
        bucket = _submission_times[client_ip]
        cutoff = now - _RATE_LIMIT_WINDOW_SECONDS
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= _RATE_LIMIT_MAX_REQUESTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="تعداد دیدگاه‌های ارسالی زیاد است؛ لطفاً چند دقیقه دیگر تلاش کنید.",
            )
        bucket.append(now)


@router.get("/{product_slug}", response_model=ProductReviewsOut)
def get_product_reviews(product_slug: str, response: Response, limit: int = Query(default=30, ge=1, le=100)):
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return ReviewService().list_approved(product_slug, limit=limit)


@router.post("", response_model=ReviewPublicOut, status_code=status.HTTP_201_CREATED)
def submit_review(body: ReviewCreate, request: Request):
    client_ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else "unknown")
    _check_rate_limit(client_ip)
    return ReviewService().submit(body)
