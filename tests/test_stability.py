"""Regression tests for the v1.1.1 stability changes using an isolated database."""
import csv
import io
import tempfile
import time
import unittest
from datetime import timedelta
from pathlib import Path
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from app import data, admin
from app.main import app


class StabilityTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_path = data.DB_PATH
        data.DB_PATH = Path(self.tmp.name) / "test.sqlite3"
        with data.SOURCE.open(encoding="utf-8-sig") as source:
            reader = csv.reader(source)
            records = data.normalize(next(reader), [next(reader) for _ in range(300)])
        from datetime import timedelta
        extras = []
        for r in records:
            start = data.parse_date(r[1])
            times = [data.utc_iso(start + timedelta(minutes=m)) for m in (0, 10, 30)]
            status = "delivered_on_time" if r[14] <= r[12] else "delivered_late"
            extras.append((r[0], "T1", "DR1", "V1", "Hub", status, 10, 106, 10.01, 106, times[-1], 3, 4,
                           "[[10,106],[10,106],[10.01,106]]", '["%s","%s","%s"]' % tuple(times), "[0,0,4]"))
        data.replace_dataset(records, "sample.csv", extras=extras)
        self.client = TestClient(app)
        self.client.__enter__()

    def tearDown(self):
        self.client.__exit__(None, None, None)
        data.DB_PATH = self.old_path
        self.tmp.cleanup()

    def login(self, username="admin", password=admin.DEMO_PASSWORD):
        return self.client.post("/api/login", json={"username": username, "password": password})

    def restart(self):
        self.client.__exit__(None, None, None)
        self.client = TestClient(app)
        self.client.__enter__()

    def test_canonical_utc(self):
        self.assertEqual(self.login().status_code, 200)
        with data.connect() as connection:
            connection.execute("UPDATE metadata SET value=? WHERE key='imported_at'",
                               ("2025-01-01T08:00:00+00:00",))
        self.assertEqual(self.client.get("/api/options").json()["metadata"]["imported_at"],
                         "2025-01-01T08:00:00Z")
        row = self.client.get("/api/deliveries").json()["rows"][0]
        detail = self.client.get("/api/deliveries/" + row["delivery_id"]).json()
        start = data.parse_date(detail["dispatch_datetime"])
        for field, minutes in (("estimated_arrival", "delivery_duration_minutes"),
                               ("estimated_deadline", "promised_minutes")):
            self.assertTrue(detail[field].endswith("Z"))
            self.assertEqual(data.parse_date(detail[field]), start + timedelta(minutes=detail[minutes]))
        trip = self.client.get("/api/gps/trips").json()["rows"][0]
        route = self.client.get("/api/gps/trips/" + trip["delivery_id"]).json()
        self.assertTrue(all(point["timestamp"].endswith("Z") for point in route["points"]))

    def test_stop_threshold_and_legacy_settings(self):
        self.assertEqual(self.login().status_code, 200)
        config = self.client.get("/api/settings").json()
        self.assertEqual(config["stop_threshold"], 5)
        trips = self.client.get("/api/gps/trips").json()["rows"]
        route_path = None
        for trip in trips:
            candidate = "/api/gps/trips/" + trip["delivery_id"]
            route = self.client.get(candidate, params={"stop_threshold": 1}).json()
            if route["stops"]:
                route_path = candidate
                break
        self.assertIsNotNone(route_path)
        updated = {**config, "stop_threshold": 120}
        self.assertEqual(self.client.put("/api/settings", json=updated).status_code, 200)
        self.assertEqual(self.client.put("/api/settings", json={**config, "stop_threshold": 0}).status_code, 422)
        self.restart()
        self.assertEqual(self.login().status_code, 200)
        route = self.client.get(route_path).json()
        self.assertEqual(route["stop_threshold"], 120)
        self.assertEqual(route["stops"], [])
        override = self.client.get(route_path, params={"stop_threshold": 1}).json()
        self.assertEqual(override["stop_threshold"], 1)
        self.assertGreater(len(override["stops"]), 0)
        self.assertEqual(self.client.get(route_path, params={"stop_threshold": 121}).status_code, 422)
        config.pop("stop_threshold")
        self.assertEqual(self.client.put("/api/settings", json=config).json()["stop_threshold"], 120)

    def test_persistent_login_limit_and_existing_password(self):
        self.assertEqual(self.login(password="123456").status_code, 401)
        for _ in range(admin.LOGIN_LIMIT - 1):
            self.assertEqual(self.login("nonexistent", "wrong").status_code, 401)
        self.restart()
        self.assertEqual(self.login().status_code, 429)
        with data.connect() as connection:
            connection.execute("UPDATE login_attempts SET attempted_at=?", (time.time() - 61,))
        self.assertEqual(self.login().status_code, 200)
        with data.connect() as connection:
            self.assertEqual(connection.execute("SELECT COUNT(*) FROM login_attempts").fetchone()[0], 0)
            connection.execute("UPDATE users SET password_hash=? WHERE username='admin'",
                               (admin.hash_password("123456"),))
        self.restart()
        self.assertEqual(self.login(password="123456").status_code, 200)

    def test_viewer_export_and_excel_precision(self):
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(self.client.post("/api/users", json={
            "username": "reader", "password": "reader-test-1", "role": "viewer"}).status_code, 201)
        self.assertEqual(self.login("reader", "reader-test-1").status_code, 200)
        row = self.client.get("/api/deliveries").json()["rows"][0]
        filters = {"q": row["delivery_id"]}
        self.assertEqual(self.client.get("/api/export/deliveries", params=filters).status_code, 200)
        response = self.client.get("/api/export/workbook", params=filters)
        self.assertEqual(response.status_code, 200)
        book = load_workbook(io.BytesIO(response.content))
        headers = [cell.value for cell in book["KPI"][1]]
        self.assertEqual(book["KPI"][2][headers.index("on_time_rate")].number_format, "0.00")
        self.assertEqual(book["KPI"][2][headers.index("total")].number_format, "General")
        book.close()
        self.assertEqual(self.client.post("/api/import", files={"file": ("x.csv", b"x")}).status_code, 403)
