"""DFD 2.0 / D5 tests, run entirely on a temporary database."""
import csv
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import Workbook
from app.main import app
from app import admin, data


class IngestTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.previous_path = data.DB_PATH
        data.DB_PATH = Path(self.tmp.name) / "test.sqlite3"
        with data.SOURCE.open(encoding="utf-8-sig") as source:
            reader = csv.reader(source)
            self.headers = next(reader)
            self.records = [next(reader) for _ in range(10)]
        data.replace_dataset(data.normalize(self.headers, self.records), "original.csv")
        self.client = TestClient(app)
        self.client.__enter__()
        self.login("admin", admin.DEMO_PASSWORD)

    def tearDown(self):
        self.client.__exit__(None, None, None)
        data.DB_PATH = self.previous_path
        self.tmp.cleanup()

    def login(self, username, password):
        response = self.client.post("/api/login", json={"username": username, "password": password})
        self.assertEqual(response.status_code, 200)

    def source_csv(self, rows):
        buffer = io.StringIO()
        csv.writer(buffer).writerows([self.headers, *rows])
        return buffer.getvalue().encode()

    def upload(self, rows, *, preview=False, partial=False):
        return self.client.post("/api/import/preview" if preview else "/api/import",
                                files={"file": ("input.csv", self.source_csv(rows), "text/csv")},
                                data={"allow_partial": str(partial).lower()})

    def metrics(self):
        return self.client.get("/api/summary").json()["metrics"]

    def batch(self, batch_id, **params):
        return self.client.get(f"/api/import/batches/{batch_id}/issues", params=params).json()

    def test_preview_strict_and_partial_import(self):
        normal = self.records[0].copy()
        normal[0] = " " + normal[0] + " "
        normal[1] = "28/01/2025 18:00:00+07:00"
        duplicate = self.records[0]
        invalid = self.records[1].copy()
        invalid[4] = "-5"
        missing = self.records[2].copy()
        missing[6] = ""
        other = self.records[3]
        rows = [normal, duplicate, invalid, missing, other, [""] * 15]
        original = self.metrics()
        preview = self.upload(rows, preview=True)
        self.assertEqual(preview.status_code, 200)
        r = preview.json()
        self.assertEqual((r["input_rows"], r["valid_rows"], r["invalid_rows"],
                          r["duplicate_rows"], r["normalized_rows"], r["blank_rows"]), (5, 2, 2, 1, 1, 1))
        self.assertEqual(r["rows"][0]["dispatch_datetime"], self.records[0][1])
        self.assertEqual(self.metrics(), original)
        self.assertEqual(self.client.get("/api/import/batches").json()["total"], 0)
        response = self.upload(rows)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.metrics(), original)
        rejected = self.batch(response.json()["batch_id"])
        self.assertEqual(rejected["batch"]["status"], "rejected")
        self.assertEqual(rejected["batch"]["imported_rows"], 0)
        self.assertEqual([row["row_number"] for row in rejected["rows"]], [3, 4, 5])
        response = self.upload(rows, partial=True)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.metrics()["total"], 2)
        batch_id = response.json()["batch_id"]
        self.assertEqual(self.batch(batch_id)["batch"]["status"], "accepted_with_exclusions")
        self.assertEqual(self.batch(batch_id, limit=1,page=2)["rows"][0]["field"], "distance_km")
        self.assertEqual(self.client.get("/api/gps/trips").json()["summary"]["trips"], 0)
        self.client.__exit__(None, None, None)
        self.client = TestClient(app)
        self.client.__enter__()
        self.login("admin", admin.DEMO_PASSWORD)
        self.assertEqual(self.batch(batch_id)["total"], 3)
        self.assertEqual(self.metrics()["total"], 2)

    def test_conflicting_duplicates_quarantine_entire_id(self):
        first = self.records[0]
        conflict = first.copy()
        conflict[4] = "99"
        r = self.upload([first, first, conflict, first, self.records[1]], preview=True).json()
        self.assertEqual(r["valid_rows"], 1)
        self.assertEqual(r["invalid_rows"], 4)
        self.assertEqual(r["duplicate_rows"], 0)
        self.assertTrue(all(issue["code"] == "duplicate_conflict" for issue in r["issues"]))
        self.assertEqual(r["rows"][0]["delivery_id"], self.records[1][0])

    def test_fatal_header_and_no_valid_rows(self):
        for partial in [False, True]:
            response = self.client.post("/api/import", files={"file": ("bad.csv", b"delivery_id\nX")},
                                        data={"allow_partial": str(partial).lower()})
            self.assertEqual(response.status_code, 400)
            issue = self.batch(response.json()["batch_id"])["rows"][0]
            self.assertEqual(issue["code"], "invalid_header")
            self.assertEqual(self.metrics()["total"], 10)
        invalid = self.records[0].copy()
        invalid[1] = "2025-01-28 11:00:00"  # Missing timezone
        response = self.upload([invalid], partial=True)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.metrics()["total"], 10)
        self.assertIn("invalid_datetime", [r["code"] for r in self.batch(response.json()["batch_id"])["rows"]])

    def test_xlsx_and_alternate_date(self):
        row = self.records[0].copy()
        row[1] = "2025/01/28 18:00:00+0700"
        book = Workbook()
        book.active.append(self.headers)
        book.active.append(row)
        buf = io.BytesIO()
        book.save(buf)
        book.close()
        response = self.client.post("/api/import", files={"file": ("source.xlsx", buf.getvalue())})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["report"]["normalized_rows"], 1)
        self.assertEqual(self.metrics()["total"], 1)
        self.assertEqual(self.client.get("/api/deliveries").json()["rows"][0]["dispatch_datetime"], self.records[0][1])

    def test_storage_failure_rolls_back_and_records_d5(self):
        original = self.metrics()
        from app import ingest
        real, calls = ingest.store_batch, []
        def fail_once(*args):
            calls.append(1)
            if len(calls) == 1:
                raise RuntimeError("storage failure")
            return real(*args)
        with patch("app.ingest.store_batch", side_effect=fail_once):
            response = self.upload(self.records[:2])
        self.assertEqual(response.status_code, 500)
        self.assertEqual(self.metrics(), original)
        self.assertEqual(self.client.get("/api/gps/trips").json()["summary"]["trips"], 0)
        self.assertEqual(self.batch(response.json()["batch_id"])["rows"][0]["code"], "storage_error")

    def test_role_permissions_and_pagination(self):
        response = self.upload(self.records[:2])
        batch_id = response.json()["batch_id"]
        for name, role in (("reader", "viewer"), ("manager", "manager")):
            r = self.client.post("/api/users", json={"username": name, "password": "Testpass123!", "role": role})
            self.assertEqual(r.status_code, 201)
        self.login("reader", "Testpass123!")
        self.assertEqual(self.client.get("/api/import/batches").status_code, 403)
        self.assertEqual(self.client.get(f"/api/import/batches/{batch_id}/issues").status_code, 403)
        self.assertEqual(self.upload(self.records, preview=True).status_code, 403)
        self.login("manager", "Testpass123!")
        self.assertEqual(self.client.get("/api/import/batches", params={"limit":1}).status_code, 200)
        self.assertEqual(self.client.get(f"/api/import/batches/{batch_id}/issues").status_code, 200)
        self.assertEqual(self.client.get("/api/import/batches/999999/issues").status_code, 404)
