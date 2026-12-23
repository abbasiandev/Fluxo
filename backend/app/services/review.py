from __future__ import annotations

from typing import Optional

from app.db.client import execute
from app.schemas.schemas import AdminReviewOut, ProductReviewsOut, ReviewCreate, ReviewPublicOut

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
        return _row_to_public(rs.rows[0])

    def list_approved(self, product_slug: str, limit: int = 30) -> ProductReviewsOut:
        clean_slug = (product_slug or "").strip().lower()
        safe_limit = max(1, min(int(limit), 100))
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
        return ProductReviewsOut(
            product_slug=clean_slug,
            count=count,
            average_rating=avg,
            reviews=reviews,
        )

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
        return _row_to_admin(rs.rows[0])

    def delete(self, review_id: int) -> bool:
        rs = execute(
            "DELETE FROM product_reviews WHERE id = ? RETURNING id",
            [review_id],
        )
        return bool(rs.rows)
