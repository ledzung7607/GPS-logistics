import csv,io,tempfile,unittest
from pathlib import Path
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from app.main import app
from app import data

class UpgradeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.old=data.DB_PATH
        data.DB_PATH=Path(cls.tmp.name)/"db.sqlite3"
        cls.client=TestClient(app)
        cls.client.__enter__()
    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None,None,None)
        data.DB_PATH=cls.old
        cls.tmp.cleanup()
    def login(self,username="admin",password="LISdemo123!"):
        r=self.client.post("/api/login",json={"username":username,"password":password})
        self.assertEqual(r.status_code,200,r.text)
    def logout(self):
        self.client.post("/api/logout")
        self.client.cookies.clear()
    def test_01_auth_roles(self):
        self.logout()
        self.assertEqual(self.client.get("/api/summary").status_code,401)
        self.assertEqual(self.client.get("/api/export/workbook").status_code,401)
        self.assertEqual(self.client.post("/api/login",json={"username":"admin","password":"bad"}).status_code,401)
        self.login()
        self.assertEqual(self.client.get("/api/me").json()["role"],"admin")
        self.assertIn("lis_session",self.client.cookies)
        with data.connect() as c:
            self.assertNotEqual(c.execute("SELECT password_hash FROM users WHERE username='admin'").fetchone()[0],"LISdemo123!")
        self.assertEqual(self.client.post("/api/users",json={"username":"reader","password":"reader-safe-1","role":"viewer"}).status_code,201)
        self.assertEqual(self.client.post("/api/users",json={"username":"manager","password":"manager-safe-1","role":"manager"}).status_code,201)
        self.assertEqual(self.client.put("/api/users/manager/role",json={"role":"viewer"}).status_code,200)
        self.assertEqual(self.client.put("/api/users/manager/role",json={"role":"manager"}).status_code,200)
        self.assertEqual(self.client.put("/api/users/admin/role",json={"role":"viewer"}).status_code,400)
        self.logout()
        self.login("reader","reader-safe-1")
        self.assertEqual(self.client.get("/api/summary").status_code,200)
        self.assertEqual(self.client.post("/api/import",files={"file":("x.csv",b"x")}).status_code,403)
        self.assertEqual(self.client.post("/api/import/preview",files={"file":("x.csv",b"x")}).status_code,403)
        self.assertEqual(self.client.get("/api/users").status_code,403)
        self.assertEqual(self.client.put("/api/settings",json={"short_minutes":30,"long_minutes":60,"risk_rate":80,"risk_sample":10}).status_code,403)
        self.logout()
        self.login("manager","manager-safe-1")
        self.assertEqual(self.client.get("/api/audit").status_code,200)
        self.assertEqual(self.client.get("/api/users").status_code,403)
        self.assertEqual(self.client.post("/api/import/preview",files={"file":("x.csv",b"x")}).status_code,400)
        self.logout()
    def test_02_settings_groups_comparison(self):
        self.login()
        settings={"short_minutes":25,"long_minutes":70,"risk_rate":85,"risk_sample":15}
        self.assertEqual(self.client.put("/api/settings",json=settings).status_code,200)
        s=self.client.get("/api/summary").json()
        self.assertEqual(s["metrics"]["total"],30000)
        for g in ("week","day","month","duration_class"):
            self.assertEqual(sum(r["total"] for r in s["groups"][g]),30000)
        total=0
        for g in ("short","normal","long"):
            summary=self.client.get("/api/summary",params={"duration":g}).json()["metrics"]
            d=self.client.get("/api/deliveries",params={"duration":g}).json()
            self.assertEqual(d["total"],summary["total"])
            total+=summary["total"]
            for r in d["rows"]:
                v=r["delivery_duration_minutes"]
                self.assertTrue(v<25 if g=="short" else v>70 if g=="long" else 25<=v<=70)
        self.assertEqual(total,30000)
        d=self.client.get("/api/compare",params={"start_a":"2025-01-01","end_a":"2025-03-31","start_b":"2025-04-01","end_b":"2025-06-29"})
        self.assertEqual(d.status_code,200,d.text)
        self.assertEqual(d.json()["a"]["total"]+d.json()["b"]["total"],30000)
        self.assertEqual(d.json()["delta"]["total"],d.json()["b"]["total"]-d.json()["a"]["total"])
        self.assertEqual(self.client.put("/api/settings",json={**settings,"short_minutes":80}).status_code,400)
    def test_03_data_preview_and_excel(self):
        self.login()
        with data.SOURCE.open(encoding="utf-8-sig") as f:
            reader=csv.reader(f);rows=[next(reader) for _ in range(4)]
        output=io.StringIO();csv.writer(output).writerows(rows)
        r=self.client.post("/api/import/preview",files={"file":("preview.csv",output.getvalue().encode())})
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()["total"],3)
        self.assertEqual(len(r.json()["rows"]),3)
        self.assertEqual(self.client.get("/api/summary").json()["metrics"]["total"],30000)
        r=self.client.get("/api/export/workbook",params={"q":"DLV-000001"})
        self.assertEqual(r.status_code,200,r.text[:100] if r.status_code!=200 else "")
        w=load_workbook(io.BytesIO(r.content),read_only=True,data_only=True)
        self.assertEqual(w.sheetnames,["KPI","Monthly","Weekly","Daily","Duration groups","Delivery records"])
        self.assertEqual(len(list(w["Delivery records"].values)),2)
        w.close()
        self.assertEqual(self.client.post("/api/import/preview",files={"file":("bad.csv",b"delivery_id\nx")}).status_code,400)
        self.assertEqual(self.client.get("/api/summary").json()["metrics"]["total"],30000)
    def test_04_password_and_session_revocation(self):
        self.login("reader","reader-safe-1")
        cookie=self.client.cookies.get("lis_session")
        self.assertEqual(self.client.post("/api/password",json={"current_password":"reader-safe-1","new_password":"reader-new-1"}).status_code,200)
        self.assertEqual(self.client.get("/api/me").status_code,401)
        self.assertEqual(self.client.post("/api/login",json={"username":"reader","password":"reader-safe-1"}).status_code,401)
        self.login("reader","reader-new-1")
        self.logout()
        self.assertEqual(self.client.get("/api/me").status_code,401)
    def test_05_cross_origin(self):
        self.login()
        r=self.client.post("/api/users",headers={"Origin":"http://evil.example"},json={"username":"baduser","password":"12345678","role":"viewer"})
        self.assertEqual(r.status_code,403)
        self.logout()

if __name__=="__main__":unittest.main()
