# LOGISTICS IQ v1.2 — Data Quality Upgrade

- New shared row validation and cleaning pipeline (CSV/XLSX), exact duplicate removal and conflicting duplicate quarantine, UTC dates and whitespace normalization.
- D5 batch and error tables, paginated role-protected API, preview/quality-log panel, and explicit opt-in for excluding bad rows.
- Atomic accepted-data replacement plus audit and D5; failed imports retain previous data.
- Six new regression tests, a small intentionally invalid demo fixture, DFD/Activity/Use Case mapping, and an in-process API benchmark.
- Existing source and bundled working database are byte-identical to v1.1.1; no real GPS/driver dataset, no new features unrelated to DFD 2.0.
- 21 automated tests passed on Linux; JS syntax check passed; Windows browser acceptance outstanding.
