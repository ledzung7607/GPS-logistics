import csv, io, tempfile, unittest
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app
from app import data

class SystemTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.old_db=data.DB_PATH
        data.DB_PATH=Path(cls.tmp.name)/"test.sqlite3"
        cls.client=TestClient(app)
        cls.client.__enter__()
        response=cls.client.post("/api/login",json={"username":"admin","password":"LISdemo123!"})
        assert response.status_code==200
    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None,None,None)
        data.DB_PATH=cls.old_db
        cls.tmp.cleanup()
    def get(self,path,**kwargs):
        r=self.client.get(path,**kwargs);self.assertEqual(r.status_code,200,r.text[:500]);return r.json()
    def test_01_reconcile(self):
        m=self.get("/api/summary")["metrics"]
        self.assertEqual(m["total"],30000);self.assertEqual(m["on_time"],22571);self.assertEqual(m["late"],7429)
        self.assertEqual(m["on_time_rate"],75.24)
        self.assertEqual(self.get("/api/summary?traffic=high")["metrics"]["total"],9775)
    def test_02_search_empty_sort(self):
        d=self.get("/api/deliveries?q=DLV-000001")
        self.assertEqual(d["total"],1)
        self.assertEqual(d["rows"][0]["delivery_id"],"DLV-000001")
        self.assertEqual(self.get("/api/summary?q=unknown")["metrics"]["on_time_rate"],None)
        rows=self.get("/api/deliveries?sort=distance_km&direction=asc")["rows"]
        self.assertEqual([r["distance_km"] for r in rows],sorted(r["distance_km"] for r in rows))
    def test_03_csv(self):
        r=self.client.get("/api/export/deliveries?traffic=high")
        self.assertEqual(r.status_code,200)
        rows=list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig"))))
        self.assertEqual(len(rows),9775)
        self.assertTrue(all(r["traffic_level"]=="high" for r in rows))
    def test_04_gps_empty_without_gps_columns(self):
        self.assertEqual(self.get("/api/gps/trips")["summary"]["trips"],0)
        self.assertEqual(self.get("/api/gps/drivers")["rows"],[])
        self.assertAlmostEqual(data.haversine((0,0),(0,1)),111.195,places=2)
    def test_05_failed_import_keeps_data(self):
        r=self.client.post("/api/import",files={"file":("broken.csv",b"delivery_id,weather\nx,clear\n","text/csv")})
        self.assertEqual(r.status_code,400)
        self.assertIn("Missing required",r.json()["detail"])
        self.assertEqual(self.get("/api/summary")["metrics"]["total"],30000)
    def test_06_valid_import(self):
        with data.SOURCE.open(newline="",encoding="utf-8") as f:
            rr=csv.reader(f); rows=[next(rr),next(rr),next(rr)]
        buf=io.StringIO();csv.writer(buf).writerows(rows)
        r=self.client.post("/api/import",files={"file":("mini.csv",buf.getvalue().encode(),"text/csv")})
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(self.get("/api/summary")["metrics"]["total"],2)
        self.assertEqual(self.get("/api/gps/trips")["summary"]["trips"],0)
if __name__=="__main__":unittest.main()
