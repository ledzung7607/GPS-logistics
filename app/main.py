from contextlib import asynccontextmanager
from fastapi import FastAPI,Request,HTTPException,Query
from fastapi.responses import FileResponse,Response,JSONResponse
from pydantic import BaseModel, Field
from fastapi.staticfiles import StaticFiles
from . import data,analytics,admin,upgrade,ingest

@asynccontextmanager
async def lifespan(app):
    data.ensure_database()
    admin.setup()
    ingest.setup()
    yield

app=FastAPI(title="Logistics Intelligence System",version="1.2.0",lifespan=lifespan)
app.mount("/assets",StaticFiles(directory=data.ROOT/"static"),name="assets")
app.include_router(upgrade.router)
app.include_router(ingest.router)

@app.middleware("http")
async def protect_api(request:Request, call_next):
    # Session cookies are same-origin. Reject unexpected cross-origin writes.
    path=request.url.path
    if path.startswith("/api/"):
        if request.method not in ("GET","HEAD","OPTIONS"):
            origin=request.headers.get("origin")
            if origin and origin.rstrip("/") != str(request.base_url).rstrip("/"):
                return JSONResponse({"detail":"Cross-origin request rejected."},status_code=403)
        if path!="/api/login":
            request.state.user=admin.current_user(request.cookies.get(admin.COOKIE))
            if not request.state.user:
                return JSONResponse({"detail":"Sign in to continue."},status_code=401)
            if path=="/api/import" and request.state.user["role"] not in ("admin","manager"):
                return JSONResponse({"detail":"Your role cannot import datasets."},status_code=403)
    response=await call_next(request)
    if path.startswith("/api/"): response.headers["Cache-Control"]="no-store"
    return response

class LoginInput(BaseModel):
    username:str=Field(max_length=60)
    password:str=Field(max_length=128)

@app.post("/api/login")
def login(payload:LoginInput,request:Request):
    key=request.client.host if request.client else "local"
    status, token, user = admin.login(payload.username, payload.password, key)
    if status == "locked":
        raise HTTPException(429, "Too many attempts; wait one minute.", headers={"Retry-After":"60"})
    if status == "invalid":
        raise HTTPException(401, "Invalid username or password.")
    response=JSONResponse(user)
    response.set_cookie(admin.COOKIE,token,max_age=admin.SESSION_SECONDS,httponly=True,samesite="strict",secure=request.url.scheme=="https",path="/")
    return response

@app.get("/api/me")
def me(request:Request): return request.state.user

@app.post("/api/logout")
def logout(request:Request):
    admin.logout(request.cookies.get(admin.COOKIE),request.state.user)
    response=JSONResponse({"message":"Signed out."})
    response.delete_cookie(admin.COOKIE,path="/")
    return response


@app.get("/",include_in_schema=False)
def index(): return FileResponse(data.ROOT/"static"/"index.html",headers={"Cache-Control":"no-cache"})

def download(body,filename):
    return Response(body,media_type="text/csv; charset=utf-8",headers={"Content-Disposition":f'attachment; filename="{filename}"'})

@app.get("/api/options")
def options():
    with data.connect() as c: return analytics.options(c)

@app.get("/api/summary")
def summary(request:Request):
    with data.connect() as c: return analytics.summary(c,request.query_params)

@app.get("/api/deliveries")
def delivery_list(request:Request,page:int=Query(1,ge=1),limit:int=Query(25,ge=1,le=200),sort:str="dispatch_datetime",direction:str="desc"):
    sort=sort if sort in data.FIELDS+("variance_minutes","punctuality") else "dispatch_datetime"
    direction="ASC" if direction.lower()=="asc" else "DESC"
    with data.connect() as c:
        w,a=analytics.filters(request.query_params,admin.settings(c))
        n=c.execute("SELECT count(*) FROM deliveries"+w,a).fetchone()[0]
        rows=c.execute(f"SELECT {analytics.DETAIL_SELECT} FROM deliveries LEFT JOIN delivery_gps USING(delivery_id){w} ORDER BY {sort} {direction},delivery_id LIMIT ? OFFSET ?",[*a,limit,(page-1)*limit]).fetchall()
        return {"rows":[dict(r) for r in rows],"total":n,"page":page,"limit":limit}

@app.get("/api/deliveries/{delivery_id}")
def delivery_detail(delivery_id:str):
    with data.connect() as c:
        r=c.execute(f"SELECT {analytics.DETAIL_SELECT} FROM deliveries LEFT JOIN delivery_gps USING(delivery_id) WHERE delivery_id=?",(delivery_id,)).fetchone()
        if not r: raise HTTPException(404,"Delivery not found")
        d=dict(r); start=data.parse_date(d["dispatch_datetime"])
        from datetime import timedelta
        d["estimated_arrival"]=data.utc_iso(start+timedelta(minutes=d["delivery_duration_minutes"]))
        d["estimated_deadline"]=data.utc_iso(start+timedelta(minutes=d["promised_minutes"]))
        return d

@app.get("/api/export/deliveries")
def export_deliveries(request:Request):
    with data.connect() as c:
        w,a=analytics.filters(request.query_params,admin.settings(c))
        source,fields=analytics.export_source(c)
        rows=c.execute(f"SELECT {analytics.DETAIL_SELECT} FROM {source}{w} ORDER BY dispatch_datetime,delivery_id",a)
        return download(analytics.csv_bytes(rows,fields+["punctuality","variance_minutes"]),"deliveries.csv")

@app.get("/api/export/kpi")
def export_kpi(request:Request):
    with data.connect() as c:
        s=analytics.summary(c,request.query_params)["metrics"]
        return download(analytics.csv_bytes([s]),"kpi_summary.csv")

GPS_FROM=" FROM deliveries JOIN delivery_gps USING(delivery_id)"
STATS=f"""COUNT(*) AS trips, COALESCE(SUM({analytics.PUNCT}),0) AS on_time, COALESCE(SUM({analytics.LATE}),0) AS late,
 ROUND(100.0*SUM({analytics.PUNCT})/COUNT(*),2) AS on_time_rate, ROUND(AVG(delivery_duration_minutes),2) AS avg_duration,
 MIN(delivery_duration_minutes) AS shortest, MAX(delivery_duration_minutes) AS longest"""
LIST_FIELDS=["delivery_id","trip_id","driver_id","vehicle_id","hub_name","delivery_status","dispatch_datetime","gps_end_datetime",
             "vehicle_type","distance_km","delivery_duration_minutes","promised_minutes","punctuality"]

def gps_filter(driver="",hub="",punctuality="",q=""):
    w,a=analytics.filters({"punctuality":punctuality,"q":q})
    for column,value in (("driver_id",driver),("hub_name",hub)):
        if value:
            w+=(" AND " if w else " WHERE ")+column+"=?"; a.append(value)
    return w,a

def gps_rows(c,w,a,tail=""):
    sql=f"SELECT {analytics.DETAIL_SELECT}{GPS_FROM}{w} ORDER BY dispatch_datetime DESC,delivery_id"+tail
    return ({k:r[k] for k in LIST_FIELDS} for r in c.execute(sql,a))

@app.get("/api/gps/trips")
def gps_trips(driver:str="",hub:str="",punctuality:str="",q:str="",page:int=Query(1,ge=1),limit:int=Query(50,ge=1,le=200)):
    w,a=gps_filter(driver,hub,punctuality,q)
    with data.connect() as c:
        summary=dict(c.execute("SELECT "+STATS+GPS_FROM+w,a).fetchone())
        rows=list(gps_rows(c,w,a,f" LIMIT {int(limit)} OFFSET {(int(page)-1)*int(limit)}"))
        hubs=[r[0] for r in c.execute("SELECT DISTINCT hub_name FROM delivery_gps ORDER BY hub_name")]
        return {"rows":rows,"summary":summary,"hubs":hubs,"page":page,"limit":limit}

@app.get("/api/gps/drivers")
def gps_drivers():
    with data.connect() as c:
        sql="SELECT driver_id, group_concat(DISTINCT hub_name) AS hubs, "+STATS+GPS_FROM+" GROUP BY driver_id ORDER BY driver_id"
        return {"rows":[dict(r) for r in c.execute(sql)]}

@app.get("/api/gps/trips/{delivery_id}")
def gps_detail(delivery_id:str,stop_threshold:float|None=Query(None,ge=1,le=120)):
    with data.connect() as c:
        row=c.execute(f"SELECT {analytics.DETAIL_SELECT}{GPS_FROM} WHERE delivery_id=?",(delivery_id,)).fetchone()
        if not row: raise HTTPException(404,"No GPS route for this delivery")
        threshold=admin.settings(c)["stop_threshold"] if stop_threshold is None else stop_threshold
        row=dict(row)
        info={k:v for k,v in row.items() if k not in ("gps_route_points","gps_timestamp","gps_speed")}
        return {**info,**data.route_for(row,threshold),"stop_threshold":threshold}

@app.get("/api/export/gps/drivers")
def export_gps_drivers():
    return download(analytics.csv_bytes(gps_drivers()["rows"]),"driver_summary.csv")

@app.get("/api/export/gps/trips")
def export_gps_trips(driver:str="",hub:str=""):
    w,a=gps_filter(driver,hub)
    with data.connect() as c:
        return download(analytics.csv_bytes(gps_rows(c,w,a),LIST_FIELDS),"gps_trips.csv")
