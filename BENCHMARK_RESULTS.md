# Local benchmark results — v1.1.1

Run: python tools/benchmark.py

Actual results from the local Linux build environment:

```
Environment: Linux x86_64, Python 3.12.16
Scope: CSV validation + SQLite replacement + simulation seeding + KPI/group summary.
Records per trial: 1,000 | Trials: 5 | Successful: 5/5 (100%)
Times (s): 0.0263, 0.0251, 0.0256, 0.0299, 0.0264
Median: 0.0263 s | P95 (nearest rank, n=5): 0.0299 s
Max: 0.0299 s | Peak process RSS: 16.94 MiB
Local targets (<=5 s per 1,000 rows; <=512 MiB): PASS
```

These timings are for the local Python data pipeline, not network response time or browser rendering. RSS is the peak working memory of this benchmark process, not the full web server. The five-trial P95 is the maximum; it is only a small-sample estimate. Re-run on the target Windows machine for formal acceptance. The script creates temporary databases and does not modify the bundled database.
