# LIS v1.1.1 — Stability Patch

Changes from supplied v1.1 Core Upgrade:
- Canonical UTC Z serialization for calculated arrival/deadline, metadata and generated timestamps.
- Admin-configurable persistent default demo stop threshold; per-trip API/UI override remains available.
- Consistent two-decimal continuous metrics display and derived Excel formats; coordinates displayed to seven decimals. Raw source values unchanged.
- Persist the existing 15 failures/60 seconds per-client login limit in SQLite. New demo password: LISdemo123!; preserve existing account credentials.
- Improve selected variable names; retain the existing viewer read/export permission, compare pp unit, risk configuration and layout.
- Add regression tests, a reproducible local benchmark, and Git history.
- No new source dataset, no real GPS, no new FR claims, no D5 cleaning pipeline.

Testing: 15/15 API/data tests pass, JavaScript syntax check passes. Windows Chrome/Edge visual acceptance and full HTTP performance/production security validation are not included.
