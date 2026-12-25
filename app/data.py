"""Dataset validation, SQLite persistence and GPS route parsing."""
import csv, io, json, math, sqlite3
from datetime import datetime, timezone, timedelta
from pathlib import Path
from contextlib import contextmanager
from typing import Iterable
from dataclasses import dataclass, field
import re

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "logistics.sqlite3"
SOURCE = ROOT / "data" / "deliveries.csv"
FIELDS = ("delivery_id","dispatch_datetime","weekday","dispatch_hour","distance_km",
          "package_weight_kg","vehicle_type","traffic_level","weather","stop_sequence",
          "driver_experience_months","warehouse_load_pct","promised_minutes","urban_density",
          "delivery_duration_minutes")
NUMERIC = {"dispatch_hour","distance_km","package_weight_kg","stop_sequence","driver_experience_months",
           "warehouse_load_pct","promised_minutes","delivery_duration_minutes"}
BINS = {"dispatch_hour":(0,23), "distance_km":(0,1e6), "package_weight_kg":(0,1e6),
        "stop_sequence":(1,1e6), "driver_experience_months":(0,1200), "warehouse_load_pct":(0,100),
        "promised_minutes":(0.0001,1e7), "delivery_duration_minutes":(0,1e7)}
INTS = {"dispatch_hour", "stop_sequence", "driver_experience_months"}
TEXT = set(FIELDS)-NUMERIC
# Optional GPS/operations columns: a file supplies all of them or none.
EXTRA = ("trip_id","driver_id","vehicle_id","hub_name","delivery_status","origin_lat","origin_lon",
         "dest_lat","dest_lon","gps_end_datetime","gps_point_count","gps_avg_speed_kmh",
         "gps_route_points","gps_timestamp","gps_speed")
EXTRA_BOUNDS = {"origin_lat":(-90,90),"dest_lat":(-90,90),"origin_lon":(-180,180),"dest_lon":(-180,180),
                "gps_point_count":(0,1e9),"gps_avg_speed_kmh":(0,1000)}
STATUSES = ("delivered_on_time","delivered_late")

@contextmanager
def connect(path=None):
    c=sqlite3.connect(path or DB_PATH, timeout=30)
    c.row_factory=sqlite3.Row
    try:
        yield c
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()

def schema(c):
    cols=", ".join(f"{x} {'REAL' if x in NUMERIC else 'TEXT'} NOT NULL"+(" PRIMARY KEY" if x=="delivery_id" else "") for x in FIELDS)
    c.execute(f"CREATE TABLE IF NOT EXISTS deliveries ({cols})")
    c.execute("CREATE INDEX IF NOT EXISTS idx_dispatch ON deliveries(dispatch_datetime)")
    c.execute("CREATE INDEX IF NOT EXISTS idx_vehicle ON deliveries(vehicle_type)")
    c.execute("CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    c.execute("DROP TABLE IF EXISTS sim_trips")
    real = set(EXTRA_BOUNDS)
    cols = ", ".join(f"{x} {'REAL' if x in real else 'TEXT'} NOT NULL" for x in EXTRA)
    c.execute(f"CREATE TABLE IF NOT EXISTS delivery_gps (delivery_id TEXT PRIMARY KEY, {cols})")
    c.execute("CREATE INDEX IF NOT EXISTS idx_gps_driver ON delivery_gps(driver_id)")

def parse_date(v):
    s=str(v).strip()
    dt=datetime.fromisoformat(s.replace("Z","+00:00"))
    if dt.tzinfo is None: raise ValueError("dispatch_datetime must include timezone, e.g. 2025-01-01T08:00:00Z")
    return dt.astimezone(timezone.utc)

def utc_iso(value, timespec="auto"):
    """Serialize an aware datetime in UTC using the canonical Z suffix."""
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("UTC serialization requires a timezone-aware datetime")
    return value.astimezone(timezone.utc).isoformat(timespec=timespec).replace("+00:00", "Z")

MAX_RECORDS = 250_000

@dataclass
class CleaningReport:
    rows: list = field(default_factory=list)
    issues: list = field(default_factory=list)
    input_rows: int = 0
    blank_rows: int = 0
    normalized_rows: int = 0
    fatal: str | None = None
    extras: list = field(default_factory=list)

    def add_issue(self, row, column, code, message):
        self.issues.append({"row_number": row, "field": column, "code": code, "message": message})

    def fail(self, code, message, row=None):
        self.fatal = message
        self.add_issue(row, None, code, message)

    def summary(self):
        duplicates = sum(issue["code"] == "duplicate_exact" for issue in self.issues)
        invalid = sum(issue["row_number"] is not None and issue["code"] not in
                      ("duplicate_exact", "invalid_header", "row_limit")
                      for issue in self.issues)
        return {"input_rows": self.input_rows, "blank_rows": self.blank_rows,
                "valid_rows": len(self.rows), "normalized_rows": self.normalized_rows,
                "duplicate_rows": duplicates, "invalid_rows": invalid,
                "issue_count": len(self.issues), "fatal": self.fatal, "gps_rows": len(self.extras)}

    def preview(self):
        dates = [row[1] for row in self.rows]
        on_time = sum(row[14] <= row[12] for row in self.rows)
        return {**self.summary(), "total": len(self.rows), "first": min(dates, default=None),
                "last": max(dates, default=None), "on_time": on_time,
                "late": len(self.rows) - on_time, "rows": [dict(zip(FIELDS, row)) for row in self.rows[:5]],
                "issues": sorted(self.issues, key=lambda issue: issue["row_number"] or 0)[:20]}


class RowError(ValueError):
    def __init__(self, column, code, message):
        super().__init__(message)
        self.column = column
        self.code = code


def parse_import_date(value):
    """Accept ISO, year-first slash, or documented D/M/Y; never infer a timezone."""
    value = str(value).strip()
    # Alternate dates have explicit separators and explicit UTC offset.
    year_first = re.fullmatch(r"(\d{4})/(\d{2})/(\d{2})([ T].+)", value)
    day_first = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})([ T].+)", value)
    if year_first:
        year, month, day, rest = year_first.groups()
        value = f"{year}-{month}-{day}{rest}"
    elif day_first:
        day, month, year, rest = day_first.groups()
        value = f"{year}-{month}-{day}{rest}"
    return parse_date(value)


def clean_row(row, column_indices):
    record = {}
    normalized = False
    for column, index in zip(FIELDS, column_indices):
        value = row[index] if index < len(row) else None
        if value is None or str(value).strip() == "":
            raise RowError(column, "missing_value", f"{column} is missing")
        text = str(value).strip()
        normalized |= text != str(value)
        if column in NUMERIC:
            try:
                number = float(value)
            except (ValueError, TypeError, OverflowError):
                raise RowError(column, "invalid_number", f"{column} must be numeric") from None
            lower, upper = BINS[column]
            if not math.isfinite(number) or not lower <= number <= upper:
                raise RowError(column, "out_of_range", f"{column} out of range")
            if column in INTS and number != int(number):
                raise RowError(column, "invalid_integer", f"{column} must be an integer")
            record[column] = number
        else:
            if len(text) > 250:
                raise RowError(column, "text_too_long", f"{column} too long")
            record[column] = text
    try:
        dispatch_time = parse_import_date(record["dispatch_datetime"])
        canonical = utc_iso(dispatch_time)
    except (ValueError, TypeError, OverflowError):
        raise RowError("dispatch_datetime", "invalid_datetime",
                       "Use a valid date/time with explicit timezone (ISO, YYYY/MM/DD or DD/MM/YYYY).") from None
    if dispatch_time.strftime("%A").lower() != record["weekday"].lower():
        raise RowError("weekday", "utc_mismatch", "weekday conflicts with UTC dispatch_datetime")
    if dispatch_time.hour != record["dispatch_hour"]:
        raise RowError("dispatch_hour", "utc_mismatch", "dispatch_hour conflicts with UTC dispatch_datetime")
    normalized |= canonical != record["dispatch_datetime"]
    record["dispatch_datetime"] = canonical
    canonical_weekday = dispatch_time.strftime("%A")
    normalized |= record["weekday"] != canonical_weekday
    record["weekday"] = canonical_weekday
    return tuple(record[column] for column in FIELDS), normalized


def clean_extra(row, indices, record):
    out = {}
    for column, index in zip(EXTRA, indices):
        value = row[index] if index < len(row) else None
        text = "" if value is None else str(value).strip()
        if not text:
            raise RowError(column, "missing_value", f"{column} is missing")
        if column in EXTRA_BOUNDS:
            low, high = EXTRA_BOUNDS[column]
            try:
                number = float(text)
            except ValueError:
                raise RowError(column, "invalid_number", f"{column} must be numeric") from None
            if not low <= number <= high:
                raise RowError(column, "out_of_range", f"{column} out of range")
            out[column] = int(number) if column == "gps_point_count" else number
        else:
            out[column] = text
    if out["delivery_status"] not in STATUSES:
        raise RowError("delivery_status", "invalid_status", "Unknown delivery_status")
    on_time = record[14] <= record[12]
    if on_time != (out["delivery_status"] == STATUSES[0]):
        raise RowError("delivery_status", "status_mismatch", "delivery_status conflicts with duration and promise")
    column = "gps_end_datetime"
    try:
        out[column] = utc_iso(parse_import_date(out[column]))
        column = "gps_route_points"
        points = json.loads(out[column])
        if len(points) < 2 or not all(-90 <= float(a) <= 90 and -180 <= float(b) <= 180 for a, b in points):
            raise ValueError
        column = "gps_timestamp"
        times = [parse_date(t) for t in json.loads(out[column])]
        if len(times) != len(points) or times != sorted(times):
            raise ValueError
        column = "gps_speed"
        speeds = json.loads(out[column])
        if len(speeds) != len(points) or not all(0 <= float(v) <= 1000 for v in speeds):
            raise ValueError
    except (ValueError, TypeError, OverflowError):
        raise RowError(column, "invalid_gps", f"{column} is invalid or does not match the route points") from None
    return tuple(out[c] for c in EXTRA)


def clean_rows(headers, rows: Iterable):
    report = CleaningReport()
    headers = [str(value).strip().lstrip("\ufeff") if value is not None else "" for value in headers]
    missing = [column for column in FIELDS if column not in headers]
    if missing:
        report.fail("invalid_header", "Missing required columns: " + ", ".join(missing), 1)
        return report
    if len(set(headers)) != len(headers):
        report.fail("invalid_header", "Duplicate column headings", 1)
        return report
    column_indices = [headers.index(column) for column in FIELDS]
    extra_indices = None
    if any(column in headers for column in EXTRA):
        absent = [column for column in EXTRA if column not in headers]
        if absent:
            report.fail("invalid_header", "Incomplete GPS columns, missing: " + ", ".join(absent), 1)
            return report
        extra_indices = [headers.index(column) for column in EXTRA]
    # Keep first exact duplicate only; quarantine EVERY valid row for a conflicting ID.
    candidates = {}
    conflicting = set()
    duplicate_lines = {}
    for line, row in enumerate(rows, 2):
        if line > MAX_RECORDS + 1:
            report.fail("row_limit", f"Maximum {MAX_RECORDS:,} input rows per import", line)
            return report
        if not any(value is not None and str(value).strip() for value in row):
            report.blank_rows += 1
            continue
        report.input_rows += 1
        if len(row) > len(headers) and any(value is not None and str(value).strip() for value in row[len(headers):]):
            report.add_issue(line, None, "row_width", "Record has extra values without column headings")
            continue
        try:
            record, normalized = clean_row(row, column_indices)
            extra = clean_extra(row, extra_indices, record) if extra_indices else None
        except RowError as error:
            report.add_issue(line, error.column, error.code, str(error))
            continue
        delivery_id = record[0]
        if delivery_id in conflicting:
            report.add_issue(line, "delivery_id", "duplicate_conflict", "Conflicting records for the same delivery ID")
        elif delivery_id not in candidates:
            candidates[delivery_id] = (line, record, normalized, extra)
        elif (record, extra) == (candidates[delivery_id][1], candidates[delivery_id][3]):
            duplicate_lines.setdefault(delivery_id, []).append(line)
        else:
            first, *_ = candidates.pop(delivery_id)
            conflicting.add(delivery_id)
            for conflict_line in [first, *duplicate_lines.pop(delivery_id, []), line]:
                report.add_issue(conflict_line, "delivery_id", "duplicate_conflict",
                                 "Conflicting records for the same delivery ID")
    for lines in duplicate_lines.values():
        for line in lines:
            report.add_issue(line, "delivery_id", "duplicate_exact", "Exact duplicate removed; first record retained")
    report.rows = [c[1] for c in candidates.values()]
    report.extras = [(c[1][0], *c[3]) for c in candidates.values() if c[3]]
    report.normalized_rows = sum(c[2] for c in candidates.values())
    if not report.rows:
        report.fail("no_valid_rows", "No valid delivery records found")
    return report


def clean_input(content, name):
    """Parse CSV/XLSX and return a complete, non-mutating validation report."""
    try:
        if name.lower().endswith(".csv"):
            reader = csv.reader(io.StringIO(content.decode("utf-8-sig"), newline=""), strict=True)
            return clean_rows(next(reader, []), reader)
        if name.lower().endswith(".xlsx"):
            from openpyxl import load_workbook
            workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
            try:
                reader = iter(workbook.active.values)
                return clean_rows(next(reader, []), reader)
            finally:
                workbook.close()
        report = CleaningReport()
        report.fail("file_type", "Choose an UTF-8 CSV or XLSX file")
    except Exception:
        # Do not include raw cell contents or parser internals in the public error log.
        report = CleaningReport()
        report.fail("parse_error", "Unable to read file as a valid UTF-8 CSV or XLSX")
    return report


def strict_rows(report):
    if report.fatal:
        raise ValueError(report.fatal)
    if report.issues:
        issue = min(report.issues, key=lambda item: item["row_number"] or 0)
        raise ValueError(f"Row {issue['row_number']}: {issue['message']}")
    return report.rows


def normalize(headers, rows: Iterable):
    """Strict compatibility wrapper for bundled-source initialization and tests."""
    return strict_rows(clean_rows(headers, rows))


def read_input(content, name):
    return strict_rows(clean_input(content, name))


def replace_dataset_on_connection(connection, rows, name, extras=()):
    schema(connection)
    connection.execute("DELETE FROM delivery_gps")
    connection.execute("DELETE FROM deliveries")
    connection.executemany(f"INSERT INTO deliveries ({','.join(FIELDS)}) VALUES ({','.join('?' for _ in FIELDS)})", rows)
    connection.executemany(f"INSERT INTO delivery_gps VALUES ({','.join('?' for _ in range(len(EXTRA)+1))})", extras)
    connection.execute("INSERT OR REPLACE INTO metadata VALUES (?,?)", ("source_name", name))
    connection.execute("INSERT OR REPLACE INTO metadata VALUES (?,?)", ("imported_at", utc_iso(datetime.now(timezone.utc))))


def replace_dataset(rows, name, path=None, extras=()):
    with connect(path) as connection:
        replace_dataset_on_connection(connection, rows, name, extras)


def ensure_database(path=None):
    with connect(path) as c:
        schema(c)
        n=c.execute("SELECT COUNT(*) FROM deliveries").fetchone()[0]
    if n==0:
        replace_dataset(read_input(SOURCE.read_bytes(),SOURCE.name),"Dataset_LIS.xlsx (bundled CSV)",path)

def haversine(a,b):
    lat1,lon1=map(math.radians,a);lat2,lon2=map(math.radians,b)
    x=math.sin((lat2-lat1)/2)**2+math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 6371.0088*2*math.asin(math.sqrt(min(1,x)))

def route_for(row, stop_threshold):
    """Route exactly as supplied by the imported file."""
    coords = json.loads(row["gps_route_points"])
    points = [{"latitude": a, "longitude": b, "timestamp": t, "speed": v} for (a, b), t, v in
              zip(coords, json.loads(row["gps_timestamp"]), json.loads(row["gps_speed"]))]
    stops = []; total = 0
    for a, b in zip(points, points[1:]):
        km = haversine((a["latitude"], a["longitude"]), (b["latitude"], b["longitude"]))
        total += km
        m = (parse_date(b["timestamp"]) - parse_date(a["timestamp"])).total_seconds() / 60
        if km < .03 and m >= stop_threshold:
            stops.append({"latitude": a["latitude"], "longitude": a["longitude"], "start": a["timestamp"], "minutes": round(m, 2)})
    return {"points": points, "gps_distance_km": round(total, 2), "stops": stops, "point_count": len(points),
            "distance_variance_pct": round((total / row["distance_km"] - 1) * 100, 2) if row["distance_km"] else None}
