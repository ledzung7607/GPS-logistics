"""Shared query filters, summaries, and CSV serialization."""
import csv,io
from .data import FIELDS, EXTRA, parse_date, utc_iso
from . import admin

PUNCT="delivery_duration_minutes <= promised_minutes"
LATE="delivery_duration_minutes > promised_minutes"
GROUPS=("vehicle_type","traffic_level","weather","urban_density","weekday")
FILTERS={"vehicle":"vehicle_type","traffic":"traffic_level","weather":"weather","density":"urban_density"}
DETAIL_SELECT="*, CASE WHEN "+PUNCT+" THEN 'On time' ELSE 'Late' END AS punctuality, ROUND(delivery_duration_minutes-promised_minutes,2) AS variance_minutes"
METRICS=f"""COUNT(*) AS total, SUM(CASE WHEN {PUNCT} THEN 1 ELSE 0 END) AS on_time,
 SUM(CASE WHEN {LATE} THEN 1 ELSE 0 END) AS late, AVG(delivery_duration_minutes) AS avg_duration,
 AVG(distance_km) AS avg_distance, SUM(distance_km) AS total_distance,
 AVG(CASE WHEN {LATE} THEN delivery_duration_minutes-promised_minutes END) AS avg_delay,
 MIN(delivery_duration_minutes) AS min_duration, MAX(delivery_duration_minutes) AS max_duration"""

def export_source(c):
    """FROM clause and column list; GPS columns only when the dataset has them."""
    if c.execute("SELECT 1 FROM delivery_gps LIMIT 1").fetchone():
        return "deliveries LEFT JOIN delivery_gps USING(delivery_id)", [*FIELDS, *EXTRA]
    return "deliveries", list(FIELDS)

def filters(p, settings=None):
    parts=[]; args=[]
    for key,col in FILTERS.items():
        if p.get(key): parts.append(f"{col}=?"); args.append(p[key])
    if p.get("start"): parts.append("substr(dispatch_datetime,1,10)>=?"); args.append(p["start"])
    if p.get("end"): parts.append("substr(dispatch_datetime,1,10)<=?"); args.append(p["end"])
    if p.get("q"): parts.append("instr(lower(delivery_id),lower(?))>0"); args.append(p["q"])
    if p.get("punctuality")=="late": parts.append(LATE)
    elif p.get("punctuality")=="on_time": parts.append(PUNCT)
    if settings:
        short,long=settings["short_minutes"],settings["long_minutes"]
        kind=p.get("duration")
        if kind=="short": parts.append("delivery_duration_minutes<?");args.append(short)
        elif kind=="normal": parts.append("delivery_duration_minutes>=? AND delivery_duration_minutes<=?");args.extend([short,long])
        elif kind=="long": parts.append("delivery_duration_minutes>?");args.append(long)
    return (" WHERE "+" AND ".join(parts) if parts else ""),args

def metric(row):
    result = dict(row)
    total = result["total"]
    result["on_time"] = result["on_time"] or 0
    result["late"] = result["late"] or 0
    result["on_time_rate"] = round(100 * result["on_time"] / total, 2) if total else None
    for field in ("avg_duration", "avg_distance", "total_distance", "avg_delay", "min_duration", "max_duration"):
        if result[field] is not None:
            result[field] = round(result[field], 2)
    return result

def summary(c,p):
    settings=admin.settings(c)
    w,a=filters(p,settings)
    main=metric(c.execute("SELECT "+METRICS+" FROM deliveries"+w,a).fetchone())
    groups={}
    for g in GROUPS:
        groups[g]=[metric(r) for r in c.execute(f"SELECT {g} AS label, {METRICS} FROM deliveries{w} GROUP BY {g} ORDER BY {g}",a)]
    groups["month"]=[metric(r) for r in c.execute(f"SELECT substr(dispatch_datetime,1,7) AS label,{METRICS} FROM deliveries{w} GROUP BY label ORDER BY label",a)]
    groups["day"]=[metric(r) for r in c.execute(f"SELECT substr(dispatch_datetime,1,10) AS label,{METRICS} FROM deliveries{w} GROUP BY label ORDER BY label",a)]
    groups["hour"]=[metric(r) for r in c.execute(f"SELECT printf('%02d:00',dispatch_hour) AS label,{METRICS} FROM deliveries{w} GROUP BY dispatch_hour ORDER BY dispatch_hour",a)]
    groups["week"]=[metric(r) for r in c.execute(f"SELECT date(dispatch_datetime, '-' || ((CAST(strftime('%w',dispatch_datetime) AS INTEGER)+6)%7) || ' days') AS label,{METRICS} FROM deliveries{w} GROUP BY label ORDER BY label",a)]
    groups["duration_class"]=[metric(r) for r in c.execute(f"SELECT CASE WHEN delivery_duration_minutes<? THEN 'Short' WHEN delivery_duration_minutes<=? THEN 'Normal' ELSE 'Long' END AS label,{METRICS} FROM deliveries{w} GROUP BY label ORDER BY MIN(delivery_duration_minutes)",[settings["short_minutes"],settings["long_minutes"],*a])]
    return {"metrics":main,"groups":groups,"settings":settings}

def options(c):
    metadata = dict(c.execute("SELECT key,value FROM metadata").fetchall())
    if metadata.get("imported_at"):
        metadata["imported_at"] = utc_iso(parse_date(metadata["imported_at"]))
    return {**{k:[r[0] for r in c.execute(f"SELECT DISTINCT {v} FROM deliveries ORDER BY {v}")] for k,v in FILTERS.items()},
            "bounds":dict(c.execute("SELECT min(substr(dispatch_datetime,1,10)) AS first,max(substr(dispatch_datetime,1,10)) AS last FROM deliveries").fetchone()),
            "metadata":metadata,
            "gps_count":c.execute("SELECT count(*) FROM delivery_gps").fetchone()[0]}

def csv_bytes(rows,fields=None):
    out=io.StringIO()
    it=iter(rows)
    first=next(it,None)
    fields=fields or (list(first.keys()) if first is not None else [])
    writer=csv.writer(out); writer.writerow(fields)
    def safe(x):
        # Protect report consumers from spreadsheet formula injection on text fields.
        if isinstance(x,str) and x.startswith(("=","+","-","@","\t","\r")): return "'"+x
        return x
    if first is not None:
        writer.writerow([safe(first[f]) for f in fields])
        for r in it: writer.writerow([safe(r[f]) for f in fields])
    return ("\ufeff"+out.getvalue()).encode("utf-8")
