from dataclasses import dataclass
import threading
from typing import Any, List, Optional, Sequence, Union

import httpx

from app.core.config import settings
from app.http_pa import make_client

_http: Optional[httpx.Client] = None
_migrated = False
_CLIENT_LOCK = threading.Lock()
_MIGRATE_LOCK = threading.Lock()
_PIPELINE_BATCH_SIZE = 50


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
        with _CLIENT_LOCK:
            if _http is None:
                _http = make_client(
                    timeout=30.0,
                    limits=httpx.Limits(
                        max_connections=20,
                        max_keepalive_connections=10,
                        keepalive_expiry=60.0,
                    ),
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
    """
    CREATE TABLE IF NOT EXISTS preorder_admin_notes (
        tracking_code TEXT PRIMARY KEY,
        admin_note    TEXT,
        updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS support_tickets (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_code    TEXT UNIQUE NOT NULL,
        customer_phone TEXT NOT NULL,
        tracking_code  TEXT,
        subject        TEXT NOT NULL,
        category       TEXT NOT NULL DEFAULT 'general',
        status         TEXT NOT NULL DEFAULT 'open',
        created_at     TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_tickets_phone_updated
        ON support_tickets(customer_phone, updated_at DESC)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_tickets_status_updated
        ON support_tickets(status, updated_at DESC)
    """,
    """
    CREATE TABLE IF NOT EXISTS ticket_messages (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id  INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        sender     TEXT NOT NULL,
        body       TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket
        ON ticket_messages(ticket_id, id ASC)
    """,
    """
    CREATE TABLE IF NOT EXISTS telemetry_errors (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        fingerprint     TEXT UNIQUE NOT NULL,
        source          TEXT NOT NULL,
        route           TEXT NOT NULL,
        message         TEXT NOT NULL,
        stack           TEXT,
        device          TEXT,
        connection_type TEXT,
        count           INTEGER NOT NULL DEFAULT 1,
        first_seen_at   TEXT NOT NULL DEFAULT (datetime('now')),
        last_seen_at    TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS telemetry_vitals (
        id                 INTEGER PRIMARY KEY AUTOINCREMENT,
        route              TEXT NOT NULL,
        is_mobile          INTEGER NOT NULL DEFAULT 0,
        connection_type    TEXT,
        ttfb_ms            INTEGER,
        fcp_ms             INTEGER,
        lcp_ms             INTEGER,
        dom_interactive_ms INTEGER,
        load_total_ms      INTEGER,
        prices_api_ms      INTEGER,
        created_at         TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_vitals_created
        ON telemetry_vitals(created_at DESC)
    """,
    """
    CREATE TABLE IF NOT EXISTS daily_visits (
        visit_date      TEXT PRIMARY KEY,
        unique_visitors INTEGER NOT NULL DEFAULT 0,
        pageviews       INTEGER NOT NULL DEFAULT 0
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS daily_visitor_hashes (
        visit_date   TEXT NOT NULL,
        visitor_hash TEXT NOT NULL,
        PRIMARY KEY (visit_date, visitor_hash)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS telemetry_traces (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        route               TEXT NOT NULL,
        is_mobile           INTEGER NOT NULL DEFAULT 0,
        device              TEXT,
        connection_type     TEXT,
        protocol            TEXT,
        nav_type            TEXT,
        rtt_ms              INTEGER,
        downlink_mbps       REAL,
        transfer_kb         INTEGER,
        redirect_ms         INTEGER,
        sw_ms               INTEGER,
        dns_ms              INTEGER,
        tcp_ms              INTEGER,
        tls_ms              INTEGER,
        server_wait_ms      INTEGER,
        download_ms         INTEGER,
        dom_parse_ms        INTEGER,
        ttfb_ms             INTEGER,
        fcp_ms              INTEGER,
        lcp_ms              INTEGER,
        dom_interactive_ms  INTEGER,
        load_total_ms       INTEGER,
        prices_api_ms       INTEGER,
        slow_resources_json TEXT,
        created_at          TEXT NOT NULL DEFAULT (datetime('now'))
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_traces_created
        ON telemetry_traces(created_at DESC)
    """,
]


def _execute_pipeline_batch(statements: Sequence[tuple[str, Optional[Sequence[Any]]]]) -> int:
    """Execute statements in pipelined chunks over Turso v2 (up to 50 per HTTP round-trip)."""
    items = list(statements)
    if not items:
        return 0

    client = _client()
    executed = 0
    for start in range(0, len(items), _PIPELINE_BATCH_SIZE):
        chunk = items[start : start + _PIPELINE_BATCH_SIZE]
        requests_payload: list[dict[str, Any]] = []
        for sql, args in chunk:
            stmt: dict[str, Any] = {"sql": sql}
            if args:
                stmt["args"] = [_to_arg(a) for a in args]
            requests_payload.append({"type": "execute", "stmt": stmt})
        requests_payload.append({"type": "close"})

        try:
            resp = client.post(
                f"{_db_base()}/v2/pipeline",
                json={"requests": requests_payload},
            )
            resp.raise_for_status()
            body = resp.json()
            results = body.get("results") if isinstance(body, dict) else None
            if not isinstance(results, list) or len(results) < len(chunk):
                raise RuntimeError(f"Unexpected Turso pipeline batch response: {body!r}")
            for item in results[: len(chunk)]:
                if isinstance(item, dict) and item.get("type") == "error":
                    raise RuntimeError(f"Turso batch statement error: {item.get('error')!r}")
                resp_obj = item.get("response") if isinstance(item, dict) else None
                res_obj = resp_obj.get("result") if isinstance(resp_obj, dict) else None
                if isinstance(res_obj, dict) and res_obj.get("error"):
                    raise RuntimeError(f"Turso batch statement error: {res_obj['error']!r}")
            executed += len(chunk)
        except Exception:
            # Safe fallback to sequential execution if pipelined batch fails.
            for sql, args in chunk:
                _query(sql, list(args) if args is not None else None)
                executed += 1
    return executed


def ensure_migrated() -> None:
    global _migrated
    if _migrated:
        return
    with _MIGRATE_LOCK:
        if _migrated:
            return
        _execute_pipeline_batch([(stmt, None) for stmt in MIGRATIONS])
        _migrated = True


def execute(sql: str, args: Optional[List] = None) -> ResultSet:
    ensure_migrated()
    return _query(sql, args)


def execute_batch(statements: Sequence[tuple[str, Optional[Sequence[Any]]]]) -> int:
    ensure_migrated()
    return _execute_pipeline_batch(statements)


def execute_once(sql: str, args: Optional[List] = None) -> ResultSet:
    """Run a statement once without protocol fallback or automatic replay."""
    ensure_migrated()
    return _query_once(sql, args)


def execute_atomic(sql: str, args: Optional[List] = None) -> ResultSet:
    """Reliable single-statement path for concurrency-sensitive mutations."""
    return execute_once(sql, args)


def run_migrations() -> None:
    ensure_migrated()
