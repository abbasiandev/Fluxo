import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from app.core.config import settings
from app.db.client import ResultSet, Row
from app.schemas.schemas import InquiryCreate
from app.services.coupon import CouponService
from app.services.inquiry import InquiryService
from app.services.order import OrderService
from app.services.payment import ZarinpalService
from app.services.sms import SMSService


class FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload
        self.content = b"{}"

    def json(self):
        return self._payload


class SqliteTursoHarness:
    """Thread-safe SQLite harness mimicking Turso single-writer serialization."""

    def __init__(self, db_path: str):
        self.lock = threading.Lock()
        self.conn = sqlite3.connect(db_path, check_same_thread=False, timeout=10.0)
        self.conn.execute("PRAGMA journal_mode=WAL")
        self._migrate()

    def _migrate(self) -> None:
        with self.lock:
            self.conn.executescript(
                """
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    telegram_id INTEGER UNIQUE NOT NULL,
                    username TEXT,
                    first_name TEXT,
                    last_name TEXT,
                    phone_number TEXT,
                    wallet REAL NOT NULL DEFAULT 0.0,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE TABLE products (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    description TEXT,
                    category TEXT NOT NULL,
                    price REAL NOT NULL,
                    duration_days INTEGER NOT NULL DEFAULT 30,
                    activation_minutes INTEGER NOT NULL DEFAULT 30,
                    activation_type TEXT NOT NULL DEFAULT 'ready_email',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    sort_order INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE orders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    product_id INTEGER NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    price_paid REAL NOT NULL,
                    account_email TEXT,
                    account_pass TEXT,
                    note TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    activated_at TEXT
                );
                CREATE TABLE preorders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tracking_code TEXT UNIQUE NOT NULL,
                    kind TEXT NOT NULL DEFAULT 'order',
                    product_slug TEXT,
                    product_name TEXT,
                    quoted_price REAL,
                    customer_phone TEXT,
                    activation_email TEXT,
                    note TEXT,
                    status TEXT NOT NULL DEFAULT 'pending',
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE TABLE coupons (
                    code TEXT PRIMARY KEY,
                    discount_type TEXT NOT NULL DEFAULT 'percent',
                    discount_value REAL NOT NULL,
                    max_discount REAL,
                    min_order_toman REAL NOT NULL DEFAULT 0,
                    max_uses INTEGER,
                    used_count INTEGER NOT NULL DEFAULT 0,
                    expires_at TEXT,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                CREATE TABLE payments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tracking_code TEXT NOT NULL,
                    authority TEXT UNIQUE NOT NULL,
                    amount_toman REAL NOT NULL,
                    coupon_code TEXT,
                    discount_toman REAL NOT NULL DEFAULT 0,
                    status TEXT NOT NULL DEFAULT 'initiated',
                    ref_id TEXT,
                    card_pan TEXT,
                    created_at TEXT NOT NULL DEFAULT (datetime('now')),
                    verified_at TEXT
                );
                CREATE TABLE otp_challenges (
                    challenge_id TEXT PRIMARY KEY,
                    phone_number TEXT NOT NULL,
                    client_ip TEXT,
                    code_hmac TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL,
                    failed_attempts INTEGER NOT NULL DEFAULT 0
                );
                """
            )
            self.conn.commit()

    def execute(self, sql: str, args=None) -> ResultSet:
        params = list(args or [])
        with self.lock:
            cur = self.conn.execute(sql, params)
            rows = [Row(values=tuple(r)) for r in cur.fetchall()]
            self.conn.commit()
            return ResultSet(rows=rows)

    def close(self) -> None:
        with self.lock:
            self.conn.close()


class RaceConditionTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self._tmpdir.name) / "race.db")
        self.db = SqliteTursoHarness(self.db_path)

    def tearDown(self) -> None:
        self.db.close()
        self._tmpdir.cleanup()

    def test_concurrent_verify_otp_allows_only_one(self) -> None:
        challenge_id = "chal-race-1"
        code = "54321"
        now = int(time.time())
        code_hmac = SMSService._code_hmac(challenge_id, code)
        self.db.execute(
            """
            INSERT INTO otp_challenges
                (challenge_id, phone_number, client_ip, code_hmac, status, created_at, expires_at, failed_attempts)
            VALUES (?, '09123456789', '1.2.3.4', ?, 'active', ?, ?, 0)
            """,
            [challenge_id, code_hmac, now, now + 120],
        )

        def attempt(_):
            try:
                return SMSService.verify_otp("09123456789", code)
            except HTTPException:
                return False

        with (
            patch("app.db.client.execute_once", side_effect=self.db.execute),
            patch("app.db.client.execute_atomic", side_effect=self.db.execute),
        ):
            with ThreadPoolExecutor(max_workers=10) as pool:
                results = list(pool.map(attempt, range(10)))

        self.assertEqual(results.count(True), 1)
        self.assertEqual(results.count(False), 9)

    def test_concurrent_send_otp_reserves_only_one(self) -> None:
        send_calls = 0
        send_lock = threading.Lock()

        def fake_post(*_args, **_kwargs):
            nonlocal send_calls
            with send_lock:
                send_calls += 1
            time.sleep(0.05)
            return FakeResponse(200, {"status": 1, "message": "موفق"})

        def attempt(_):
            try:
                SMSService.send_otp_sync("09123456789", client_ip="5.6.7.8")
                return "ok"
            except HTTPException as exc:
                return exc.status_code

        with (
            patch.object(settings, "sms_ir_api_key", "test-key"),
            patch.object(settings, "sms_ir_template_id", 445038),
            patch.object(settings, "sms_ir_parameter_name", "Code"),
            patch("app.db.client.execute_atomic", side_effect=self.db.execute),
            patch("app.services.sms.httpx.Client.post", side_effect=fake_post),
        ):
            with ThreadPoolExecutor(max_workers=10) as pool:
                results = list(pool.map(attempt, range(10)))

        self.assertEqual(results.count("ok"), 1)
        self.assertEqual(results.count(429), 9)
        self.assertEqual(send_calls, 1)

    def test_concurrent_wallet_order_never_overdraws(self) -> None:
        self.db.execute(
            "INSERT INTO users (telegram_id, first_name, wallet) VALUES (1001, 'Test', 100000.0)"
        )
        self.db.execute(
            "INSERT INTO products (id, name, category, price, is_active) VALUES (1, 'Claude Pro', 'AI', 100000.0, 1)"
        )

        def attempt(_):
            return OrderService().create(1001, 1) is not None

        with (
            patch("app.services.user.execute", side_effect=self.db.execute),
            patch("app.services.product.execute", side_effect=self.db.execute),
            patch("app.services.order.execute", side_effect=self.db.execute),
        ):
            with ThreadPoolExecutor(max_workers=10) as pool:
                results = list(pool.map(attempt, range(10)))

        self.assertEqual(results.count(True), 1)
        self.assertEqual(results.count(False), 9)
        wallet = self.db.execute("SELECT wallet FROM users WHERE telegram_id = 1001").rows[0].values[0]
        self.assertEqual(wallet, 0.0)
        order_count = self.db.execute("SELECT COUNT(*) FROM orders").rows[0].values[0]
        self.assertEqual(order_count, 1)

    def test_concurrent_payment_verify_calls_gateway_and_coupon_once(self) -> None:
        self.db.execute(
            "INSERT INTO preorders (tracking_code, kind, product_name, quoted_price, customer_phone, activation_email, status) "
            "VALUES ('FLX-RACE01', 'order', 'Claude Pro', 5000000, '09123456789', 'buyer@gmail.com', 'pending')"
        )
        self.db.execute(
            "INSERT INTO coupons (code, discount_type, discount_value, max_uses, used_count, is_active) "
            "VALUES ('ONCE1', 'percent', 10, 1, 0, 1)"
        )
        self.db.execute(
            "INSERT INTO payments (tracking_code, authority, amount_toman, coupon_code, discount_toman, status) "
            "VALUES ('FLX-RACE01', 'AUTH-RACE-1', 5000000, 'ONCE1', 500000, 'initiated')"
        )

        verify_calls = 0
        verify_lock = threading.Lock()

        def fake_verify(*_args, **_kwargs):
            nonlocal verify_calls
            with verify_lock:
                verify_calls += 1
            time.sleep(0.05)
            return FakeResponse(200, {"data": {"code": 100, "ref_id": 777888, "card_pan": "6037****9999"}})

        def attempt(_):
            return ZarinpalService().verify_callback("AUTH-RACE-1", "OK")

        with (
            patch.object(settings, "zarinpal_merchant_id", "00000000-0000-0000-0000-000000000000"),
            patch("app.services.payment.execute", side_effect=self.db.execute),
            patch("app.services.coupon.execute", side_effect=self.db.execute),
            patch("app.services.payment.httpx.Client.post", side_effect=fake_verify),
        ):
            with ThreadPoolExecutor(max_workers=10) as pool:
                results = list(pool.map(attempt, range(10)))

        self.assertEqual(verify_calls, 1)
        self.assertEqual(sum(1 for r in results if r.get("ok")), 1)
        pay_status = self.db.execute("SELECT status FROM payments WHERE authority = 'AUTH-RACE-1'").rows[0].values[0]
        self.assertEqual(pay_status, "paid")
        used = self.db.execute("SELECT used_count FROM coupons WHERE code = 'ONCE1'").rows[0].values[0]
        self.assertEqual(used, 1)

    def test_concurrent_coupon_increment_respects_max_uses(self) -> None:
        self.db.execute(
            "INSERT INTO coupons (code, discount_type, discount_value, max_uses, used_count, is_active) "
            "VALUES ('LIM1', 'fixed', 50000, 1, 0, 1)"
        )
        with patch("app.services.coupon.execute", side_effect=self.db.execute):
            with ThreadPoolExecutor(max_workers=10) as pool:
                results = list(pool.map(lambda _: CouponService().increment_usage("LIM1"), range(10)))

        self.assertEqual(results.count(True), 1)
        self.assertEqual(results.count(False), 9)
        used = self.db.execute("SELECT used_count FROM coupons WHERE code = 'LIM1'").rows[0].values[0]
        self.assertEqual(used, 1)

    def test_concurrent_inquiry_create_generates_unique_tracking_codes(self) -> None:
        def create_one(i: int):
            return InquiryService().create(
                InquiryCreate(
                    kind="order",
                    product_slug="claude-pro",
                    product_name="Claude Pro",
                    quoted_price=6000000,
                    customer_phone=f"0912000000{i}",
                    activation_email=f"user{i}@gmail.com",
                )
            ).tracking_code

        with patch("app.services.inquiry.execute", side_effect=self.db.execute):
            with ThreadPoolExecutor(max_workers=10) as pool:
                codes = list(pool.map(create_one, range(10)))

        self.assertEqual(len(set(codes)), 10)


if __name__ == "__main__":
    unittest.main()
