"""Local prototype accounts, opaque sessions, role checks and audit settings."""
import hashlib
import hmac
import secrets
import time
import re
from datetime import datetime, timezone
from . import data

COOKIE = "lis_session"
SESSION_SECONDS = 8 * 60 * 60
ROLES = ("admin", "manager", "viewer")
DEFAULTS = {"short_minutes": 30, "long_minutes": 60, "risk_rate": 80, "risk_sample": 10, "stop_threshold": 5}
DEMO_PASSWORD = "LISdemo123!"
LOGIN_LIMIT = 15
LOGIN_WINDOW_SECONDS = 60
ROUNDS = 240_000

def hash_password(password):
    salt = secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), ROUNDS)
    return salt + ":" + derived.hex()

def check_password(password, encoded):
    try:
        salt, digest = encoded.split(":")
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), ROUNDS).hex()
        return hmac.compare_digest(actual, digest)
    except (ValueError, TypeError):
        return False

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

def setup():
    with data.connect() as c:
        c.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                username TEXT PRIMARY KEY, password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin','manager','viewer')), created_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS audit_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL,
                action TEXT NOT NULL, detail TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value REAL NOT NULL);
            CREATE TABLE IF NOT EXISTS login_attempts (
                client_key TEXT NOT NULL, attempted_at REAL NOT NULL);
            CREATE INDEX IF NOT EXISTS idx_login_attempts_client ON login_attempts(client_key, attempted_at);
            CREATE INDEX IF NOT EXISTS idx_login_attempts_time ON login_attempts(attempted_at);
        """)
        if not c.execute("SELECT 1 FROM users WHERE role='admin'").fetchone():
            c.execute("INSERT INTO users VALUES (?,?,?,?)", ("admin",hash_password(DEMO_PASSWORD),"admin",now()))
        for k,v in DEFAULTS.items():
            c.execute("INSERT OR IGNORE INTO settings VALUES (?,?)",(k,v))
        c.execute("DELETE FROM sessions WHERE expires_at <= ?", (int(time.time()),))

def now():
    return data.utc_iso(datetime.now(timezone.utc), timespec="seconds")

def audit(c, actor, action, detail=""):
    c.execute("INSERT INTO audit_log(at,actor,action,detail) VALUES (?,?,?,?)",(now(),actor,action,str(detail)[:500]))

def settings(c):
    result=DEFAULTS.copy()
    # Supports the original source DB before startup migration.
    if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='settings'").fetchone():
        result.update({r[0]:r[1] for r in c.execute("SELECT key,value FROM settings") if r[0] in DEFAULTS})
    return result

def current_user(token):
    if not token or len(token)>256: return None
    with data.connect() as c:
        row=c.execute("""SELECT u.username,u.role FROM sessions s JOIN users u ON u.username=s.username
            WHERE s.token_hash=? AND s.expires_at>?""",(token_hash(token),int(time.time()))).fetchone()
        return dict(row) if row else None

def login(username, password, client_key):
    """Persist the existing per-client failure limit across process restarts."""
    with data.connect() as connection:
        # Serialize count/check/record so concurrent attempts cannot bypass the limit.
        connection.execute("BEGIN IMMEDIATE")
        current_time = time.time()
        connection.execute("DELETE FROM login_attempts WHERE attempted_at <= ?",
                           (current_time - LOGIN_WINDOW_SECONDS,))
        failures = connection.execute(
            "SELECT COUNT(*) FROM login_attempts WHERE client_key=?", (client_key,)
        ).fetchone()[0]
        if failures >= LOGIN_LIMIT:
            return "locked", None, None
        account = connection.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
        if not account or not check_password(password, account["password_hash"]):
            connection.execute("INSERT INTO login_attempts VALUES (?,?)", (client_key, current_time))
            return "invalid", None, None
        connection.execute("DELETE FROM login_attempts WHERE client_key=?", (client_key,))
        token = secrets.token_urlsafe(32)
        connection.execute("DELETE FROM sessions WHERE expires_at<=?", (int(current_time),))
        connection.execute("INSERT INTO sessions VALUES (?,?,?)",
                           (token_hash(token), username, int(current_time) + SESSION_SECONDS))
        audit(connection, username, "login")
        return "ok", token, {"username": username, "role": account["role"]}

def logout(token,user):
    with data.connect() as c:
        if token: c.execute("DELETE FROM sessions WHERE token_hash=?",(token_hash(token),))
        if user: audit(c,user["username"],"logout")

def create_user(c, username, password, role):
    if not re.fullmatch(r"[A-Za-z0-9_.-]{3,40}",username):
        raise ValueError("Username must be 3–40 letters, digits, dots, hyphens or underscores.")
    if role not in ROLES: raise ValueError("Invalid role")
    if not 8<=len(password)<=128: raise ValueError("Password must have 8–128 characters.")
    if c.execute("SELECT 1 FROM users WHERE username=?",(username,)).fetchone():
        raise ValueError("Username already exists.")
    c.execute("INSERT INTO users VALUES (?,?,?,?)",(username,hash_password(password),role,now()))
