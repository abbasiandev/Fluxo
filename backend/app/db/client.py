from dataclasses import dataclass
from typing import Any, Optional, List, Union

import httpx

from app.core.config import settings
from app.http_pa import make_client

_http: Optional[httpx.Client] = None
_migrated = False


@dataclass
class Row:
    values: tuple


@dataclass
class ResultSet:
    rows: List[Row]


def _db_base() -> str:
    url = settings.turso_url.strip()
    if url.startswith("libsql://"):
        return f"https://{url.removeprefix('libsql://').rstrip('/')}"
    return url.rstrip("/")


def _client() -> httpx.Client:
    global _http
    if _http is None:
        _http = make_client(
            timeout=30.0,
            headers={
                "Authorization": f"Bearer {settings.turso_auth_token}",
                "Content-Type": "application/json",
            },
        )
    return _http


def _cell(value: Any) -> Any:
    if isinstance(value, dict):
        kind = value.get("type")
        if kind == "null":
            return None
        if kind == "integer":
            return int(value["value"])
        if kind == "float":
            return float(value["value"])
        return value.get("value")
    return value


def _parse_rows(result: dict) -> List[Row]:
    rows_out: List[Row] = []
    raw_rows = result.get("rows") or []
    for row in raw_rows:
        if row and isinstance(row[0], dict):
            rows_out.append(Row(values=tuple(_cell(c) for c in row)))
        else:
            rows_out.append(Row(values=tuple(row)))
    return rows_out


def _first_result(body: Any) -> dict:
    if isinstance(body, list):
        item = body[0]
        if isinstance(item, dict) and "results" in item:
            return item["results"]
        return item
    if isinstance(body, dict):
        results = body.get("results")
        if isinstance(results, list) and results:
            first = results[0]
            if isinstance(first, dict) and "response" in first:
                return first["response"].get("result") or {}
            return first
    raise RuntimeError(f"Unexpected Turso response: {body!r}")


def _to_arg(value: Any) -> dict:
    if value is None:
        return {"type": "null"}
    if isinstance(value, bool):
        return {"type": "integer", "value": "1" if value else "0"}
    if isinstance(value, int):
        return {"type": "integer", "value": str(value)}
    if isinstance(value, float):
        return {"type": "float", "value": str(value)}
    return {"type": "text", "value": str(value)}


def _query(sql: str, args: Optional[List] = None) -> ResultSet:
    client = _client()
    args = args or []

    v2_stmt: dict = {"sql": sql}
    if args:
        v2_stmt["args"] = [_to_arg(a) for a in args]

    try:
        resp = client.post(
            f"{_db_base()}/v2/pipeline",
            json={"requests": [{"type": "execute", "stmt": v2_stmt}, {"type": "close"}]},
        )
        resp.raise_for_status()
        result = _first_result(resp.json())
        if isinstance(result, dict) and result.get("error"):
            raise RuntimeError(result["error"])
        return ResultSet(rows=_parse_rows(result))
    except Exception as v2_err:
        try:
            resp = client.post(
                _db_base(),
                json={"statements": [{"q": sql, "params": args}]},
            )
            resp.raise_for_status()
            result = _first_result(resp.json())
            if isinstance(result, dict) and result.get("error"):
                raise RuntimeError(result["error"])
            return ResultSet(rows=_parse_rows(result))
        except Exception as v1_err:
            raise RuntimeError(f"Turso v2: {v2_err}; Turso v1: {v1_err}") from v1_err


def _query_once(sql: str, args: Optional[List] = None) -> ResultSet:
    """Execute exactly once through Turso v2, without protocol fallback."""
    client = _client()
    args = args or []
    stmt: dict = {"sql": sql}
    if args:
        stmt["args"] = [_to_arg(a) for a in args]

    resp = client.post(
        f"{_db_base()}/v2/pipeline",
        json={"requests": [{"type": "execute", "stmt": stmt}, {"type": "close"}]},
    )
    resp.raise_for_status()
    result = _first_result(resp.json())
    if isinstance(result, dict) and result.get("error"):
        raise RuntimeError("Turso statement failed")
    return ResultSet(rows=_parse_rows(result))


MIGRATIONS = [
    """
    CREATE TABLE IF NOT EXISTS users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        telegram_id   INTEGER UNIQUE NOT NULL,
        username      TEXT,
        first_name    TEXT,
        last_name     TEXT,
        phone_number  TEXT,
        wallet        REAL    NOT NULL DEFAULT 0.0,
        is_active     INTEGER NOT NULL DEFAULT 1,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS products (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        name          TEXT    NOT NULL,
        description   TEXT,
        category      TEXT    NOT NULL,
        price         REAL    NOT NULL,
        duration_days INTEGER NOT NULL,
        activation_minutes INTEGER NOT NULL DEFAULT 30,
        activation_type TEXT NOT NULL DEFAULT 'personal_email',
        is_active     INTEGER NOT NULL DEFAULT 1,
        sort_order    INTEGER NOT NULL DEFAULT 0,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS orders (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       INTEGER NOT NULL REFERENCES users(id),
        product_id    INTEGER NOT NULL REFERENCES products(id),
        status        TEXT    NOT NULL DEFAULT 'pending',
        price_paid    REAL    NOT NULL,
        account_email TEXT,
        account_pass  TEXT,
        note          TEXT,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
        activated_at  TEXT
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS topups (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       INTEGER NOT NULL REFERENCES users(id),
        amount        REAL    NOT NULL,
        method        TEXT    NOT NULL DEFAULT 'card',
        status        TEXT    NOT NULL DEFAULT 'pending',
        reference     TEXT,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS catalog_price_overrides (
        slug       TEXT PRIMARY KEY,
        price      REAL NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS otp_challenges (
        challenge_id TEXT PRIMARY KEY,
        phone_number TEXT NOT NULL,
        client_ip TEXT,
        code_hmac TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        failed_attempts INTEGER NOT NULL DEFAULT 0
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_otp_phone_created
        ON otp_challenges(phone_number, created_at DESC)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_otp_ip_created
        ON otp_challenges(client_ip, created_at DESC)
    """,
    """
    CREATE TABLE IF NOT EXISTS preorders (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        tracking_code    TEXT UNIQUE NOT NULL,
        kind             TEXT NOT NULL DEFAULT 'order',
        product_slug     TEXT,
        product_name     TEXT,
        quoted_price     REAL,
        customer_phone   TEXT,
        activation_email TEXT,
        note             TEXT,
        status           TEXT NOT NULL DEFAULT 'pending',
        created_at       TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_preorders_phone_created
        ON preorders(customer_phone, created_at DESC)
    """,
    """
    CREATE TABLE IF NOT EXISTS product_reviews (
        id                   INTEGER PRIMARY KEY AUTOINCREMENT,
        product_slug         TEXT NOT NULL,
        author_name          TEXT NOT NULL,
        rating               INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        comment              TEXT NOT NULL,
        tracking_code        TEXT,
        is_verified_purchase INTEGER NOT NULL DEFAULT 0,
        status               TEXT NOT NULL DEFAULT 'pending',
        admin_reply          TEXT,
        created_at           TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_reviews_slug_status
        ON product_reviews(product_slug, status, created_at DESC)
    """,
    """
    CREATE TABLE IF NOT EXISTS coupons (
        code            TEXT PRIMARY KEY,
        discount_type   TEXT NOT NULL DEFAULT 'percent',
        discount_value  REAL NOT NULL,
        max_discount    REAL,
        min_order_toman REAL NOT NULL DEFAULT 0,
        max_uses        INTEGER,
        used_count      INTEGER NOT NULL DEFAULT 0,
        expires_at      TEXT,
        is_active       INTEGER NOT NULL DEFAULT 1,
        created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS payments (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        tracking_code  TEXT NOT NULL,
        authority      TEXT UNIQUE NOT NULL,
        amount_toman   REAL NOT NULL,
        coupon_code    TEXT,
        discount_toman REAL NOT NULL DEFAULT 0,
        status         TEXT NOT NULL DEFAULT 'initiated',
        ref_id         TEXT,
        card_pan       TEXT,
        created_at     TEXT NOT NULL DEFAULT (datetime('now')),
        verified_at    TEXT
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_payments_tracking
        ON payments(tracking_code)
    """,
    """
    CREATE TABLE IF NOT EXISTS renewal_reminders (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        tracking_code  TEXT UNIQUE NOT NULL,
        product_slug   TEXT,
        product_name   TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        duration_days  INTEGER NOT NULL DEFAULT 30,
        activated_at   TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at     TEXT NOT NULL,
        reminded_at    TEXT,
        status         TEXT NOT NULL DEFAULT 'active'
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_renewals_due
        ON renewal_reminders(status, reminded_at, expires_at)
    """,
]


def ensure_migrated() -> None:
    global _migrated
    if _migrated:
        return
    for stmt in MIGRATIONS:
        _query(stmt)
    _migrated = True


def execute(sql: str, args: Optional[List] = None) -> ResultSet:
    ensure_migrated()
    return _query(sql, args)


def execute_once(sql: str, args: Optional[List] = None) -> ResultSet:
    """Run a statement once without protocol fallback or automatic replay."""
    ensure_migrated()
    return _query_once(sql, args)


def execute_atomic(sql: str, args: Optional[List] = None) -> ResultSet:
    """Reliable single-statement path for concurrency-sensitive mutations."""
    return execute_once(sql, args)


def run_migrations() -> None:
    ensure_migrated()
