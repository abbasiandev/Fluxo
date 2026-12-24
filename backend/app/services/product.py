import threading
import time
from typing import Optional, List

from app.core.config import settings
from app.db.client import execute
from app.schemas.schemas import ProductOut

_CATALOG_CACHE_LOCK = threading.Lock()
_CATALOG_CACHE_VALUE: Optional[tuple[dict[str, float], str | None]] = None
_CATALOG_CACHE_EXPIRES_AT = 0.0
_ACTIVE_PRODUCTS_CACHE: dict[Optional[str], tuple[List[ProductOut], float]] = {}
_CATEGORIES_CACHE: Optional[tuple[List[str], float]] = None


def invalidate_catalog_price_cache() -> None:
    global _CATALOG_CACHE_VALUE, _CATALOG_CACHE_EXPIRES_AT, _CATEGORIES_CACHE
    with _CATALOG_CACHE_LOCK:
        _CATALOG_CACHE_VALUE = None
        _CATALOG_CACHE_EXPIRES_AT = 0.0
        _ACTIVE_PRODUCTS_CACHE.clear()
        _CATEGORIES_CACHE = None


def set_catalog_price_cache(prices: dict[str, float], updated_at: str | None) -> None:
    """Immediately publish newly computed live prices into RAM cache."""
    global _CATALOG_CACHE_VALUE, _CATALOG_CACHE_EXPIRES_AT
    ttl = max(0, int(getattr(settings, "catalog_price_cache_ttl_seconds", 30)))
    with _CATALOG_CACHE_LOCK:
        _CATALOG_CACHE_VALUE = (dict(prices), updated_at)
        _CATALOG_CACHE_EXPIRES_AT = time.monotonic() + ttl
        _ACTIVE_PRODUCTS_CACHE.clear()


def _row_to_product(row) -> ProductOut:
    cols = [
        "id", "name", "description", "category", "price", "duration_days",
        "activation_minutes", "activation_type", "is_active",
    ]
    data = dict(zip(cols, row.values))
    data["is_active"] = bool(data["is_active"])
    data["price"] = float(data["price"])
    return ProductOut(**data)


class ProductService:

    def list_catalog_price_overrides(self) -> tuple[dict[str, float], str | None]:
        global _CATALOG_CACHE_VALUE, _CATALOG_CACHE_EXPIRES_AT
        now = time.monotonic()
        with _CATALOG_CACHE_LOCK:
            if _CATALOG_CACHE_VALUE is not None and now < _CATALOG_CACHE_EXPIRES_AT:
                return dict(_CATALOG_CACHE_VALUE[0]), _CATALOG_CACHE_VALUE[1]

        rs = execute(
            "SELECT slug, price, MAX(updated_at) OVER () FROM catalog_price_overrides"
        )
        if not rs.rows:
            value: tuple[dict[str, float], str | None] = ({}, None)
        else:
            prices = {str(row.values[0]): float(row.values[1]) for row in rs.rows}
            updated_at = str(rs.rows[0].values[2]) if rs.rows[0].values[2] else None
            value = (prices, updated_at)

        ttl = max(0, int(getattr(settings, "catalog_price_cache_ttl_seconds", 300)))
        with _CATALOG_CACHE_LOCK:
            _CATALOG_CACHE_VALUE = value
            _CATALOG_CACHE_EXPIRES_AT = time.monotonic() + ttl
        return dict(value[0]), value[1]

    def list_active(self, category: Optional[str] = None) -> List[ProductOut]:
        now = time.monotonic()
        with _CATALOG_CACHE_LOCK:
            cached = _ACTIVE_PRODUCTS_CACHE.get(category)
            if cached and now < cached[1]:
                return list(cached[0])

        if category:
            rs = execute(
                """
                SELECT id, name, description, category, price, duration_days,
                       activation_minutes, activation_type, is_active
                FROM products WHERE is_active=1 AND category=? ORDER BY sort_order
                """,
                [category],
            )
        else:
            rs = execute(
                """
                SELECT id, name, description, category, price, duration_days,
                       activation_minutes, activation_type, is_active
                FROM products WHERE is_active=1 ORDER BY sort_order
                """
            )
        items = [_row_to_product(r) for r in rs.rows]
        ttl = max(0, int(getattr(settings, "catalog_price_cache_ttl_seconds", 300)))
        with _CATALOG_CACHE_LOCK:
            _ACTIVE_PRODUCTS_CACHE[category] = (items, time.monotonic() + ttl)
        return list(items)

    def get(self, product_id: int) -> Optional[ProductOut]:
        rs = execute(
            """
            SELECT id, name, description, category, price, duration_days,
                   activation_minutes, activation_type, is_active
            FROM products WHERE id=? AND is_active=1
            """,
            [product_id],
        )
        if not rs.rows:
            return None
        return _row_to_product(rs.rows[0])

    def categories(self) -> List[str]:
        global _CATEGORIES_CACHE
        now = time.monotonic()
        with _CATALOG_CACHE_LOCK:
            if _CATEGORIES_CACHE is not None and now < _CATEGORIES_CACHE[1]:
                return list(_CATEGORIES_CACHE[0])

        rs = execute("SELECT DISTINCT category FROM products WHERE is_active=1")
        cats = [r.values[0] for r in rs.rows]
        ttl = max(0, int(getattr(settings, "catalog_price_cache_ttl_seconds", 300)))
        with _CATALOG_CACHE_LOCK:
            _CATEGORIES_CACHE = (cats, time.monotonic() + ttl)
        return list(cats)

    def list_all(self) -> List[ProductOut]:
        rs = execute(
            """
            SELECT id, name, description, category, price, duration_days,
                   activation_minutes, activation_type, is_active
            FROM products ORDER BY sort_order
            """
        )
        return [_row_to_product(r) for r in rs.rows]

    def update_price(self, product_id: int, price: float) -> Optional[ProductOut]:
        rs = execute(
            """
            UPDATE products SET price=?
            WHERE id=?
            RETURNING id, name, description, category, price, duration_days,
                      activation_minutes, activation_type, is_active
            """,
            [price, product_id],
        )
        if not rs.rows:
            return None
        invalidate_catalog_price_cache()
        return _row_to_product(rs.rows[0])
