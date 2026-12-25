# v1.2 benchmark results

Run from project root: python tools/benchmark.py and python tools/benchmark_api.py

Actual Linux results — pipeline:
```
Environment: Linux x86_64, Python 3.12.16
Scope: CSV validation + SQLite replacement + simulation seeding + KPI/group summary.
Records per trial: 1,000 | Trials: 5 | Successful: 5/5 (100%)
Times (s): 0.0335, 0.0295, 0.0268, 0.0259, 0.0296
Median: 0.0295 s | P95 (nearest rank, n=5): 0.0335 s
Max: 0.0335 s | Peak process RSS: 18.09 MiB
Local targets (<=5 s per 1,000 rows; <=512 MiB): PASS
```

Actual Linux results — in-process API:
```
Environment: Linux x86_64, Python 3.12.16
Scope: FastAPI TestClient (in-process ASGI, no network/browser), 1,000 CSV rows, 10 trials.
Successful: 10/10 (100%); each import and summary response verified.
POST /api/import (clean + SQLite + D5 + audit + JSON): median 0.0210 s, P95 0.0761 s, max 0.0761 s
GET /api/summary (KPI + groups + JSON): median 0.0117 s, P95 0.0144 s, max 0.0144 s
Combined: median 0.0327 s, P95 0.0905 s, max 0.0905 s
Peak process RSS: 46.67 MiB (server app and test client)
Local 1,000-row time/memory targets: PASS
```

Both use temporary databases. The ASGI request benchmark measures the application stack (not network transmission, browser, or concurrent user load). NFR-16 and NFR-17 targets achieved locally; the specified Windows test PC still needs verification. P95 is a nearest-rank estimate with 5/10 trials, not a large-sample production measure.
