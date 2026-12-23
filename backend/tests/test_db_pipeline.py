import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import MagicMock, patch

from app.db import client as db_client
from app.db.client import ResultSet, Row
from app.services.product import ProductService, invalidate_catalog_price_cache


class FakePipelineResp:
    def __init__(self, count: int, with_error: bool = False):
        self._count = count
        self._with_error = with_error

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict:
        results = []
        for i in range(self._count):
            if self._with_error and i == 0:
                results.append({"type": "error", "error": {"message": "boom"}})
            else:
                results.append({"type": "ok", "response": {"type": "execute", "result": {"rows": []}}})
        results.append({"type": "ok", "response": {"type": "close"}})
        return {"results": results}


class DbPipelineAndCacheTests(unittest.TestCase):
    def setUp(self) -> None:
        invalidate_catalog_price_cache()

    def tearDown(self) -> None:
        invalidate_catalog_price_cache()

    def test_execute_batch_sends_single_pipeline_request(self) -> None:
        fake_http = MagicMock()
        fake_http.post.return_value = FakePipelineResp(count=3)
        stmts = [
            ("UPDATE products SET price=? WHERE id=?", [1000, 1]),
            ("UPDATE products SET price=? WHERE id=?", [2000, 2]),
            ("UPDATE products SET price=? WHERE id=?", [3000, 3]),
        ]
        with patch.object(db_client, "_client", return_value=fake_http):
            count = db_client._execute_pipeline_batch(stmts)
        self.assertEqual(count, 3)
        self.assertEqual(fake_http.post.call_count, 1)
        payload = fake_http.post.call_args.kwargs["json"]
        self.assertEqual(len(payload["requests"]), 4)  # 3 executes + 1 close

    def test_ensure_migrated_runs_once_under_concurrency(self) -> None:
        old_flag = db_client._migrated
        db_client._migrated = False
        try:
            with patch.object(db_client, "_execute_pipeline_batch", return_value=len(db_client.MIGRATIONS)) as mock_batch:
                with ThreadPoolExecutor(max_workers=10) as pool:
                    list(pool.map(lambda _: db_client.ensure_migrated(), range(10)))
            self.assertEqual(mock_batch.call_count, 1)
        finally:
            db_client._migrated = old_flag

    def test_product_service_caches_and_invalidates_on_update(self) -> None:
        row = Row(values=(19, "ChatGPT Plus", "desc", "ChatGPT", 6500000.0, 30, 30, "ready_email", 1))
        svc = ProductService()
        with patch("app.services.product.execute", return_value=ResultSet(rows=[row])) as mock_exec:
            first = svc.list_active()
            second = svc.list_active()
            self.assertEqual(len(first), 1)
            self.assertEqual(len(second), 1)
            self.assertEqual(mock_exec.call_count, 1)

            # Updating a price invalidates the cache immediately
            svc.update_price(19, 6600000.0)
            self.assertEqual(mock_exec.call_count, 2)

            svc.list_active()
            self.assertEqual(mock_exec.call_count, 3)


if __name__ == "__main__":
    unittest.main()
