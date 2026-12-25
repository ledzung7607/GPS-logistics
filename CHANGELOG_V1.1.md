# LOGISTICS IQ v1.1 – Core System Upgrade

Built directly from the supplied Logistics Intelligence System v1.0 ZIP.

## Quick demo (Windows)
1. Unzip into a new directory (do not overwrite v1.0).
2. Enter logistics-lis and run START_WINDOWS.bat. Python 3.11+; first setup installs dependencies.
3. Open http://127.0.0.1:8000, click Đăng nhập, log in using admin / 123456.
4. Visit Performance analysis: apply filters, change grouping, compare periods.
5. Visit Settings & accounts: edit short/long and risk thresholds; create Manager/Viewer accounts and change their roles.
6. Visit Data management: select the bundled data/deliveries.csv and click Preview & validate; this does not replace the data.
7. Visit Reports & exports: download Excel (six sheets), CSV, or Print / save PDF.
8. Change the demo password if using this with private data.

Default KPI reconciliation: 30,000 deliveries; 22,571 on time; 7,429 late; 75.24% on time; average 50.76 min and 10.45 km.

All source data and original 180 simulated trips are preserved. Account/settings tables are added automatically on first startup. No installer, .venv, real GPS, new addresses, ML, real driver identity, or actual delivery completion statuses are bundled. Browser visual testing and target-Windows acceptance remain pending.

Automated tests: 11/11 passed in the development environment. To rerun: pip install httpx; python -m unittest discover -s tests -v
