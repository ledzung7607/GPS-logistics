@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (set "PY=py -3") else (set "PY=python")
if not exist ".venv\Scripts\python.exe" (
  echo Creating Python environment...
  %PY% -m venv .venv
  if errorlevel 1 goto fail
)
".venv\Scripts\python.exe" -c "import fastapi,uvicorn,multipart,openpyxl" >nul 2>nul
if errorlevel 1 (
  echo Installing dependencies. Internet access is needed for first setup.
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto fail
)
echo Open http://127.0.0.1:8000 in Chrome or Edge. Keep this window open.
start "" "http://127.0.0.1:8000"
".venv\Scripts\python.exe" run.py
pause
exit /b
:fail
echo Setup failed. Install Python 3.11 or later and retry, or refer to README.md.
pause
