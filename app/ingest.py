"""DFD 2.0: validate, clean, quarantine, persist D5 and replace accepted data."""
from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import JSONResponse, Response
import csv, io, json
from starlette.concurrency import run_in_threadpool

from . import admin, data

router = APIRouter()
MAX_BYTES = 50 * 1024 * 1024


def setup():
    """Additive migration: existing deliveries, users and settings are retained."""
    with data.connect() as connection:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS import_batches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                at TEXT NOT NULL, actor TEXT NOT NULL, filename TEXT NOT NULL,
                status TEXT NOT NULL, input_rows INTEGER NOT NULL,
                blank_rows INTEGER NOT NULL, valid_rows INTEGER NOT NULL,
                normalized_rows INTEGER NOT NULL, duplicate_rows INTEGER NOT NULL,
                invalid_rows INTEGER NOT NULL, issue_count INTEGER NOT NULL,
                imported_rows INTEGER NOT NULL, detail TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS import_errors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                batch_id INTEGER NOT NULL REFERENCES import_batches(id),
                row_number INTEGER, field TEXT, code TEXT NOT NULL, message TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_import_errors_batch ON import_errors(batch_id, row_number, id);
        """)
        columns = [row[1] for row in connection.execute("PRAGMA table_info(import_errors)")]
        if "raw_row" not in columns:
            connection.execute("ALTER TABLE import_errors ADD COLUMN raw_row TEXT")


def raw_rows(content, name):
    """Original cells keyed by record number (header is 1), kept so bad rows can be exported."""
    try:
        if name.lower().endswith(".csv"):
            rows = list(csv.reader(io.StringIO(content.decode("utf-8-sig"), newline="")))
        else:
            from openpyxl import load_workbook
            book = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
            rows = list(book.active.values)
            book.close()
        headers = [str(h or "") for h in rows[0]]
        return {n: {h: "" if v is None else str(v) for h, v in zip(headers, row)}
                for n, row in enumerate(rows[1:], 2)}
    except Exception:
        return {}


def require_import_role(request):
    if request.state.user["role"] not in ("admin", "manager"):
        raise HTTPException(403, "Your role cannot manage dataset imports.")
    return request.state.user["username"]


def store_batch(connection, report, actor, filename, status, detail, imported_rows):
    summary = report.summary()
    cursor = connection.execute(
        """INSERT INTO import_batches
        (at, actor, filename, status, input_rows, blank_rows, valid_rows, normalized_rows,
         duplicate_rows, invalid_rows, issue_count, imported_rows, detail)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (admin.now(), actor, filename, status, summary["input_rows"], summary["blank_rows"],
         summary["valid_rows"], summary["normalized_rows"], summary["duplicate_rows"],
         summary["invalid_rows"], summary["issue_count"], imported_rows, detail))
    batch_id = cursor.lastrowid
    connection.executemany(
        "INSERT INTO import_errors(batch_id,row_number,field,code,message,raw_row) VALUES (?,?,?,?,?,?)",
        ((batch_id, issue["row_number"], issue["field"], issue["code"], issue["message"],
          json.dumps(report.raw[issue["row_number"]], ensure_ascii=False) if issue["row_number"] in getattr(report, "raw", {}) else None)
         for issue in report.issues))
    admin.audit(connection, actor, "import_rejected" if status == "rejected" else "import_accepted",
                f"Batch {batch_id}: {filename}: {detail}")
    return batch_id


def commit_import(report, actor, filename, allow_partial, oversized=False):
    if report.fatal:
        detail = report.fatal
    elif report.issues and not allow_partial:
        detail = ("Rows would be excluded. Review the report and explicitly allow importing only valid "
                  "rows, or correct the file. Existing dataset was not changed.")
    else:
        detail = None
    if detail:
        with data.connect() as connection:
            batch_id = store_batch(connection, report, actor, filename, "rejected", detail, 0)
        return JSONResponse({"detail": detail, "batch_id": batch_id, "report": report.preview()},
                            status_code=413 if oversized else 400)

    count = len(report.rows)
    status = "accepted_with_exclusions" if report.issues else "accepted"
    detail = f"Imported {count:,} records; {report.summary()['duplicate_rows']:,} duplicates and {report.summary()['invalid_rows']:,} invalid rows excluded."
    try:
        # Data, metadata, regenerated demo, D5 and audit commit or roll back together.
        with data.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            data.replace_dataset_on_connection(connection, report.rows, filename, report.extras)
            batch_id = store_batch(connection, report, actor, filename, status, detail, count)
    except Exception:
        report.fail("storage_error", "Unable to save dataset; previous accepted data was retained.")
        with data.connect() as connection:
            batch_id = store_batch(connection, report, actor, filename, "rejected", report.fatal, 0)
        return JSONResponse({"detail": report.fatal, "batch_id": batch_id, "report": report.preview()},
                            status_code=500)
    return {"message": detail, "total": count, "batch_id": batch_id, "report": report.preview()}


async def get_report(file):
    raw = await file.read(MAX_BYTES + 1)
    filename = (file.filename or "upload").replace("\\", "/").split("/")[-1][:250]
    if len(raw) > MAX_BYTES:
        report = data.CleaningReport()
        report.fail("file_size", "Maximum file size: 50 MB")
        return report, filename, True
    report = await run_in_threadpool(data.clean_input, raw, filename)
    if report.issues:
        report.raw = await run_in_threadpool(raw_rows, raw, filename)
    return report, filename, False


@router.get("/api/import/batches/{batch_id}/errors.xlsx")
def export_errors(request: Request, batch_id: int):
    require_import_role(request)
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    with data.connect() as connection:
        issues = connection.execute(
            "SELECT row_number,field,message,raw_row FROM import_errors WHERE batch_id=? ORDER BY row_number,id",
            (batch_id,)).fetchall()
    if not issues:
        raise HTTPException(404, "No errors recorded for this batch.")
    records = {}
    for issue in issues:
        item = records.setdefault(issue["row_number"], {"errors": [], "raw": json.loads(issue["raw_row"] or "{}")})
        item["errors"].append(f"{issue['field'] or 'file'}: {issue['message']}")
    headers = list(dict.fromkeys(key for item in records.values() for key in item["raw"]))
    book = Workbook()
    sheet = book.active
    sheet.title = "Error rows"
    sheet.append(["Row number", "Error reason", *headers])
    for number, item in records.items():
        sheet.append([number, "; ".join(item["errors"]), *[item["raw"].get(h, "") for h in headers]])
    for row in sheet.iter_rows():
        for cell in row:
            if isinstance(cell.value, str):
                cell.data_type = "s"  # never let uploaded text run as a formula
    for cell in sheet[1]:
        cell.font = Font(bold=True)
        cell.fill = PatternFill("solid", fgColor="FFCF00")
    sheet.freeze_panes = "C2"
    sheet.column_dimensions["B"].width = 60
    output = io.BytesIO()
    book.save(output)
    return Response(output.getvalue(),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="error_rows_batch_{batch_id}.xlsx"'})


@router.post("/api/import/preview")
async def preview(request: Request, file: UploadFile = File(...)):
    require_import_role(request)
    report, _, oversized = await get_report(file)
    preview_data = report.preview()
    if report.fatal:
        return JSONResponse({"detail": report.fatal, "report": preview_data},
                            status_code=413 if oversized else 400)
    return preview_data


@router.post("/api/import")
async def import_data(request: Request, file: UploadFile = File(...),
                      allow_partial: bool = Form(False)):
    actor = require_import_role(request)
    report, filename, oversized = await get_report(file)
    return await run_in_threadpool(commit_import, report, actor, filename, allow_partial, oversized)


@router.get("/api/import/batches")
def batches(request: Request, page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100)):
    require_import_role(request)
    with data.connect() as connection:
        total = connection.execute("SELECT COUNT(*) FROM import_batches").fetchone()[0]
        rows = connection.execute("SELECT * FROM import_batches ORDER BY id DESC LIMIT ? OFFSET ?",
                                  (limit, (page - 1) * limit))
        return {"rows": [dict(row) for row in rows], "total": total, "page": page, "limit": limit}


@router.get("/api/import/batches/{batch_id}/issues")
def batch_issues(request: Request, batch_id: int, page: int = Query(1, ge=1),
                 limit: int = Query(20, ge=1, le=100)):
    require_import_role(request)
    with data.connect() as connection:
        batch = connection.execute("SELECT * FROM import_batches WHERE id=?", (batch_id,)).fetchone()
        if not batch:
            raise HTTPException(404, "Import batch not found.")
        rows = connection.execute(
            """SELECT row_number,field,code,message FROM import_errors WHERE batch_id=?
            ORDER BY row_number,id LIMIT ? OFFSET ?""", (batch_id, limit, (page - 1) * limit))
        return {"batch": dict(batch), "rows": [dict(row) for row in rows],
                "total": batch["issue_count"], "page": page, "limit": limit}
