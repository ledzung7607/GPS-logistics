"""GPS column import: stdlib only, no web server needed."""
import csv, io, json, tempfile, unittest
from pathlib import Path
from app import data

ROW = dict(zip(data.FIELDS, ["D1","2025-01-01T08:00:00Z","Wednesday",8,2,1,"van","low","clear",1,12,50,45,"rural",30]))
GPS = dict(zip(data.EXTRA, ["T1","DR1","V1","Hub","delivered_on_time",10.0,106.0,10.01,106.0,"2025-01-01T08:30:00Z",3,4,
    json.dumps([[10,106],[10,106],[10.01,106]]),
    json.dumps(["2025-01-01T08:00:00Z","2025-01-01T08:10:00Z","2025-01-01T08:30:00Z"]), "[0,0,4]"]))

def clean(rows, headers=None):
    out = io.StringIO()
    writer = csv.DictWriter(out, headers or [*data.FIELDS, *data.EXTRA], extrasaction="ignore")
    writer.writeheader(); writer.writerows(rows)
    return data.clean_input(out.getvalue().encode(), "a.csv")

class GpsImportTest(unittest.TestCase):
    def test_import_and_route(self):
        report = clean([{**ROW, **GPS}])
        self.assertEqual((len(report.rows), len(report.extras), report.issues), (1, 1, []))
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "t.db"
            data.replace_dataset(report.rows, "a.csv", path, report.extras)
            with data.connect(path) as c:
                row = dict(c.execute("SELECT * FROM deliveries JOIN delivery_gps USING(delivery_id)").fetchone())
        route = data.route_for(row, 5)
        self.assertEqual((route["point_count"], len(route["stops"])), (3, 1))

    def test_rejects_bad_gps(self):
        for change, code in (({"gps_speed": "[1]"}, "invalid_gps"), ({"delivery_status": "delivered_late"}, "status_mismatch")):
            self.assertEqual(clean([{**ROW, **GPS, **change}]).issues[0]["code"], code)
        self.assertIsNotNone(clean([{**ROW, **GPS}], [*data.FIELDS, "trip_id"]).fatal)

    def test_without_gps_columns(self):
        report = clean([ROW], list(data.FIELDS))
        self.assertEqual((len(report.rows), report.extras), (1, []))
