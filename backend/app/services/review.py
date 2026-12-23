from __future__ import annotations

import threading
import time
from typing import Optional

from app.db.client import execute
from app.schemas.schemas import AdminReviewOut, ProductReviewsOut, ReviewCreate, ReviewPublicOut

_REVIEW_CACHE_TTL_SECONDS = 60.0
_REVIEW_CACHE_LOCK = threading.Lock()
_REVIEW_CACHE: dict[tuple[str, int], tuple[ProductReviewsOut, float]] = {}


def invalidate_review_cache(product_slug: Optional[str] = None) -> None:
    with _REVIEW_CACHE_LOCK:
        if product_slug is None:
            _REVIEW_CACHE.clear()
            return
        clean = product_slug.strip().lower()
        for key in [k for k in _REVIEW_CACHE if k[0] == clean]:
            _REVIEW_CACHE.pop(key, None)

_REVIEW_COLS = [
    "id",
    "product_slug",
    "author_name",
    "rating",
    "comment",
    "tracking_code",
    "is_verified_purchase",
    "status",
    "admin_reply",
    "created_at",
]


def _row_to_dict(row) -> dict:
    data = dict(zip(_REVIEW_COLS, row.values))
    data["is_verified_purchase"] = bool(data.get("is_verified_purchase"))
    return data


def _row_to_public(row) -> ReviewPublicOut:
    data = _row_to_dict(row)
    return ReviewPublicOut(**{k: v for k, v in data.items() if k in ReviewPublicOut.model_fields})


def _row_to_admin(row) -> AdminReviewOut:
    data = _row_to_dict(row)
    return AdminReviewOut(**{k: v for k, v in data.items() if k in AdminReviewOut.model_fields})


class ReviewService:
    def _is_verified_order(self, product_slug: str, tracking_code: Optional[str]) -> bool:
        if not tracking_code:
            return False
        rs = execute(
            "SELECT product_slug FROM preorders WHERE tracking_code = ?",
            [tracking_code.strip().upper()],
        )
        if not rs.rows:
            return False
        order_slug = rs.rows[0].values[0]
        if order_slug and str(order_slug).strip().lower() != product_slug.strip().lower():
            return False
        return True

    def submit(self, payload: ReviewCreate) -> ReviewPublicOut:
        verified = self._is_verified_order(payload.product_slug, payload.tracking_code)
        rs = execute(
            """
            INSERT INTO product_reviews (
                product_slug, author_name, rating, comment,
                tracking_code, is_verified_purchase, status
            )
            VALUES (?, ?, ?, ?, ?, ?, 'pending')
            RETURNING id, product_slug, author_name, rating, comment,
                      tracking_code, is_verified_purchase, status, admin_reply, created_at
            """,
            [
                payload.product_slug,
                payload.author_name,
                payload.rating,
                payload.comment,
                payload.tracking_code,
                1 if verified else 0,
            ],
        )
        invalidate_review_cache(payload.product_slug)
        return _row_to_public(rs.rows[0])

    def list_approved(self, product_slug: str, limit: int = 30) -> ProductReviewsOut:
        clean_slug = (product_slug or "").strip().lower()
        safe_limit = max(1, min(int(limit), 100))
        cache_key = (clean_slug, safe_limit)
        now = time.monotonic()
        with _REVIEW_CACHE_LOCK:
            cached = _REVIEW_CACHE.get(cache_key)
            if cached and now < cached[1]:
                return cached[0]

        rs = execute(
            """
            SELECT id, product_slug, author_name, rating, comment,
                   tracking_code, is_verified_purchase, status, admin_reply, created_at
            FROM product_reviews
            WHERE product_slug = ? AND status = 'approved'
            ORDER BY is_verified_purchase DESC, created_at DESC, id DESC
            LIMIT ?
            """,
            [clean_slug, safe_limit],
        )
        reviews = [_row_to_public(row) for row in rs.rows]
        count = len(reviews)
        avg = round(sum(r.rating for r in reviews) / count, 1) if count else 0.0
        result = ProductReviewsOut(
            product_slug=clean_slug,
            count=count,
            average_rating=avg,
            reviews=reviews,
        )
        with _REVIEW_CACHE_LOCK:
            _REVIEW_CACHE[cache_key] = (result, time.monotonic() + _REVIEW_CACHE_TTL_SECONDS)
        return result

    def list_all_admin(self, limit: int = 100) -> list[AdminReviewOut]:
        safe_limit = max(1, min(int(limit), 200))
        rs = execute(
            """
            SELECT id, product_slug, author_name, rating, comment,
                   tracking_code, is_verified_purchase, status, admin_reply, created_at
            FROM product_reviews
            ORDER BY
                CASE status
                    WHEN 'pending' THEN 0
                    WHEN 'approved' THEN 1
                    ELSE 2
                END,
                created_at DESC,
                id DESC
            LIMIT ?
            """,
            [safe_limit],
        )
        return [_row_to_admin(row) for row in rs.rows]

    def moderate(
        self,
        review_id: int,
        status: str,
        admin_reply: Optional[str] = None,
    ) -> Optional[AdminReviewOut]:
        rs = execute(
            """
            UPDATE product_reviews
            SET status = ?, admin_reply = ?
            WHERE id = ?
            RETURNING id, product_slug, author_name, rating, comment,
                      tracking_code, is_verified_purchase, status, admin_reply, created_at
            """,
            [status, admin_reply, review_id],
        )
        if not rs.rows:
            return None
        invalidate_review_cache()
        return _row_to_admin(rs.rows[0])

    def delete(self, review_id: int) -> bool:
        rs = execute(
            "DELETE FROM product_reviews WHERE id = ? RETURNING id",
            [review_id],
        )
        if rs.rows:
            invalidate_review_cache()
            return True
        return False
