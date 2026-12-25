#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -c 'import fastapi, uvicorn, multipart, openpyxl' 2>/dev/null || .venv/bin/python -m pip install -r requirements.txt
echo "Open http://127.0.0.1:8000 in your browser."
.venv/bin/python run.py
