"""Core upgrade endpoints; all API endpoints are protected by main middleware."""
import io
from datetime import date
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from . import data, analytics, admin

router=APIRouter()

def require(request, *roles):
    u=request.state.user
    if u["role"] not in roles:
        raise HTTPException(403,"Your role cannot perform this operation.")
    return u["username"]

class UserInput(BaseModel):
    username: str = Field(max_length=40)
    password: str = Field(max_length=128)
    role: str

class RoleInput(BaseModel):
    role: str

class PasswordInput(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8,max_length=128)

class SettingsInput(BaseModel):
    short_minutes: float = Field(ge=1, le=1440)
    long_minutes: float = Field(ge=2, le=2880)
    risk_rate: float = Field(ge=1, le=100)
    risk_sample: int = Field(ge=1, le=10000)
    stop_threshold: float | None = Field(default=None, ge=1, le=120)

@router.get("/api/settings")
def get_settings():
    with data.connect() as c: return admin.settings(c)

@router.put("/api/settings")
def set_settings(payload:SettingsInput, request:Request):
    actor=require(request,"admin")
    d=payload.model_dump(exclude_none=True)
    if d["short_minutes"]>=d["long_minutes"]:
        raise HTTPException(400,"Short threshold must be smaller than long threshold.")
    with data.connect() as c:
        c.executemany("INSERT OR REPLACE INTO settings VALUES (?,?)",d.items())
        admin.audit(c,actor,"settings_updated",str(d))
        return admin.settings(c)

@router.get("/api/users")
def users(request:Request):
    require(request,"admin")
    with data.connect() as c:
        return {"rows":[dict(r) for r in c.execute("SELECT username,role,created_at FROM users ORDER BY username")]}

@router.post("/api/users",status_code=201)
def new_user(payload:UserInput,request:Request):
    actor=require(request,"admin")
    try:
        with data.connect() as c:
            admin.create_user(c,payload.username,payload.password,payload.role)
            admin.audit(c,actor,"user_created",payload.username+" ("+payload.role+")")
    except ValueError as e: raise HTTPException(400,str(e))
    return {"message":"Account created."}

@router.put("/api/users/{username}/role")
def update_role(username:str,payload:RoleInput,request:Request):
    actor=require(request,"admin")
    if username==actor: raise HTTPException(400,"You cannot change your own role.")
    if payload.role not in admin.ROLES: raise HTTPException(400,"Invalid role.")
    with data.connect() as c:
        old=c.execute("SELECT role FROM users WHERE username=?",(username,)).fetchone()
        if not old: raise HTTPException(404,"Account not found.")
        c.execute("UPDATE users SET role=? WHERE username=?",(payload.role,username))
        c.execute("DELETE FROM sessions WHERE username=?",(username,))
        admin.audit(c,actor,"role_changed",username+": "+old["role"]+" → "+payload.role)
    return {"message":"Role updated; the account must sign in again."}

@router.post("/api/password")
def password(payload:PasswordInput,request:Request):
    user=request.state.user["username"]
    with data.connect() as c:
        old=c.execute("SELECT password_hash FROM users WHERE username=?",(user,)).fetchone()[0]
        if not admin.check_password(payload.current_password,old):
            raise HTTPException(400,"Current password is incorrect.")
        c.execute("UPDATE users SET password_hash=? WHERE username=?",(admin.hash_password(payload.new_password),user))
        c.execute("DELETE FROM sessions WHERE username=?",(user,))
        admin.audit(c,user,"password_changed")
    return {"message":"Password changed. Sign in again."}

@router.get("/api/audit")
def audit(request:Request):
    require(request,"admin","manager")
    with data.connect() as c:
        sql="SELECT at,actor,action,detail FROM audit_log"
        # Managers may see import activity only, admins see all account/settings events.
        if request.state.user["role"]=="manager": sql+=" WHERE action IN ('import_accepted','import_rejected')"
        return {"rows":[dict(r) for r in c.execute(sql+" ORDER BY id DESC LIMIT 100")]}

@router.get("/api/compare")
def compare(request:Request,start_a:str,end_a:str,start_b:str,end_b:str):
    for start,end in ((start_a,end_a),(start_b,end_b)):
        try:
            if date.fromisoformat(start)>date.fromisoformat(end): raise ValueError()
        except ValueError: raise HTTPException(400,"Use valid dates with start <= end for both periods.")
    p=dict(request.query_params)
    with data.connect() as c:
        a=analytics.summary(c,{**p,"start":start_a,"end":end_a})["metrics"]
        b=analytics.summary(c,{**p,"start":start_b,"end":end_b})["metrics"]
    delta={k:round(b[k]-a[k],2) if a[k] is not None and b[k] is not None else None for k in a}
    return {"a":a,"b":b,"delta":delta}

@router.get("/api/export/workbook")
def workbook(request:Request):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    from openpyxl.utils import get_column_letter
    book=Workbook(write_only=True)
    def sheet(name,fields,rows):
        from openpyxl.cell import WriteOnlyCell
        w=book.create_sheet(name)
        w.freeze_panes="A2"
        for i,f in enumerate(fields,1):
            w.column_dimensions[get_column_letter(i)].width=min(34,max(15,len(f)+3))
        head=[]
        for f in fields:
            cell=WriteOnlyCell(w,value=f);cell.font=Font(bold=True,color="FFCF00");cell.fill=PatternFill("solid",fgColor="18181B");head.append(cell)
        w.append(head)
        for row in rows:
            values=[]
            for f in fields:
                v=row[f]
                if isinstance(v,str) and v.startswith(("=","+","-","@","\t","\r")): v="'"+v
                if f in {"on_time_rate","avg_duration","avg_distance","total_distance","avg_delay","min_duration","max_duration","variance_minutes"} and isinstance(v, (int,float)):
                    cell=WriteOnlyCell(w,value=v)
                    cell.number_format="0.00"
                    values.append(cell)
                else:
                    values.append(v)
            w.append(values)
    with data.connect() as c:
        s=analytics.summary(c,request.query_params)
        w,args=analytics.filters(request.query_params,admin.settings(c))
        sheet("KPI",list(s["metrics"]),[s["metrics"]])
        for key,label in (("month","Monthly"),("week","Weekly"),("day","Daily"),("duration_class","Duration groups")):
            group=s["groups"][key];fields=["label",*s["metrics"]]
            sheet(label,fields,group)
        source,fields=analytics.export_source(c)
        sheet("Delivery records",[*fields,"punctuality","variance_minutes"],
              c.execute("SELECT "+analytics.DETAIL_SELECT+" FROM "+source+w+" ORDER BY dispatch_datetime,delivery_id",args))
    out=io.BytesIO(); book.save(out)
    return Response(out.getvalue(),media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition":'attachment; filename="lis_performance.xlsx"'})
