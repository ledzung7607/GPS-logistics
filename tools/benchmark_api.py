"""Measure in-process HTTP/ASGI requests with auth, D5, import and KPI serialization."""
import csv
import io
import math
import platform
import statistics
import sys
import tempfile
import time
from itertools import islice
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from app import admin, data
from app.main import app
from benchmark import peak_memory_mib


def describe(label, times):
    p95 = sorted(times)[math.ceil(.95 * len(times)) - 1]
    print(f"{label}: median {statistics.median(times):.4f} s, P95 {p95:.4f} s, max {max(times):.4f} s")


def main():
    with data.SOURCE.open(encoding="utf-8-sig", newline="") as source:
        buffer = io.StringIO()
        csv.writer(buffer).writerows(islice(csv.reader(source), 1001))
    payload = buffer.getvalue().encode()
    import_times, summary_times, combined_times = [], [], []
    previous_db = data.DB_PATH
    try:
        with tempfile.TemporaryDirectory() as folder:
            data.DB_PATH = Path(folder) / "benchmark.sqlite3"
            data.replace_dataset(data.read_input(payload, "sample.csv"), "sample.csv")
            with TestClient(app) as client:
                login = client.post("/api/login", json={"username":"admin", "password":admin.DEMO_PASSWORD})
                login.raise_for_status()
                for _ in range(10):
                    start = time.perf_counter()
                    response = client.post("/api/import", files={"file":("benchmark.csv", payload, "text/csv")})
                    imported = time.perf_counter()
                    response.raise_for_status()
                    if response.json()["total"] != 1000:
                        raise RuntimeError("Unexpected import count")
                    summary = client.get("/api/summary")
                    finished = time.perf_counter()
                    summary.raise_for_status()
                    if summary.json()["metrics"]["total"] != 1000:
                        raise RuntimeError("Unexpected KPI count")
                    import_times.append(imported - start)
                    summary_times.append(finished - imported)
                    combined_times.append(finished - start)
    finally:
        data.DB_PATH = previous_db
    peak = peak_memory_mib()
    print(f"Environment: {platform.system()} {platform.machine()}, Python {platform.python_version()}")
    print("Scope: FastAPI TestClient (in-process ASGI, no network/browser), 1,000 CSV rows, 10 trials.")
    print("Successful: 10/10 (100%); each import and summary response verified.")
    describe("POST /api/import (clean + SQLite + D5 + audit + JSON)", import_times)
    describe("GET /api/summary (KPI + groups + JSON)", summary_times)
    describe("Combined", combined_times)
    print(f"Peak process RSS: {peak:.2f} MiB (server app and test client)")
    passed = max(combined_times) <= 5 and peak <= 512
    print(f"Local 1,000-row time/memory targets: {'PASS' if passed else 'FAIL'}")
    if not passed:
        sys.exit(1)


if __name__ == "__main__":
    main()
