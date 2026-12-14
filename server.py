"""
Local studio server — accounts + video library backed by SQLite.
No dependencies: uses only the Python standard library.

Run:  python server.py 900
Then: http://localhost:900/index.html

API:
  POST /api/signup   {username, password}
  POST /api/login    {username, password}
  POST /api/logout
  GET  /api/me
  GET  /api/videos            -> list current user's videos
  POST /api/videos            -> JSON {name, dataUrl} (base64 webm)
  GET  /api/video/<id>        -> stream webm
  DELETE /api/video/<id>      -> delete a video
Videos expire automatically after VIDEO_TTL_HOURS (default 24).
"""
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "studio.db")
VIDEO_TTL_HOURS = int(os.environ.get("VIDEO_TTL_HOURS", "24"))
MAX_UPLOAD_BYTES = 60 * 1024 * 1024  # 60 MB
SESSION_DAYS = 7
STATIC_FILES = {
    "index.html", "styles.css", "app.js", "presets.js", "geometry.js",
    "README.md", "vercel.json", "start-localhost.bat", "favicon.ico", "favicon.svg"
}

# ---------------------------- database ----------------------------
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with db() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            pass_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS videos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            mime TEXT NOT NULL,
            data BLOB NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        """)
    cleanup_expired()

def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)

def cleanup_expired():
    now = utcnow().isoformat()
    with db() as conn:
        conn.execute("DELETE FROM videos WHERE expires_at < ?", (now,))
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))

def now_iso():
    return utcnow().isoformat()

def expire_video():
    return (utcnow() + timedelta(hours=VIDEO_TTL_HOURS)).isoformat()

def expire_session():
    return (utcnow() + timedelta(days=SESSION_DAYS)).isoformat()

def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 120000)
    return salt + ":" + dk.hex()

def verify_password(password, stored):
    try:
        salt, digest = stored.split(":", 1)
    except ValueError:
        return False
    calc = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 120000)
    return hmac.compare_digest(calc.hex(), digest)

# ---------------------------- helpers -----------------------------
def json_response(handler, code, obj, cookie=None):
    body = json.dumps(obj).encode()
    handler.send_response(code)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    if cookie is not None:
        handler.send_header("Set-Cookie", cookie)
    handler.end_headers()
    handler.wfile.write(body)

def read_json(handler):
    length = int(handler.headers.get("Content-Length", "0"))
    if length <= 0 or length > MAX_UPLOAD_BYTES * 2:
        return {}
    raw = handler.rfile.read(length)
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return {}

def get_cookie(handler, name):
    raw = handler.headers.get("Cookie", "")
    for part in raw.split(";"):
        k, _, v = part.strip().partition("=")
        if k == name:
            return v
    return None

def current_user(handler):
    token = get_cookie(handler, "studio_session")
    if not token:
        return None
    with db() as conn:
        row = conn.execute(
            "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id=s.user_id "
            "WHERE s.token=? AND s.expires_at > ?", (token, now_iso())
        ).fetchone()
    return {"id": row["id"], "username": row["username"]} if row else None

def set_session(user_id):
    token = secrets.token_urlsafe(32)
    with db() as conn:
        conn.execute("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)",
                     (token, user_id, expire_session()))
    return "studio_session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d" % (
        token, SESSION_DAYS * 86400)

# ---------------------------- handler -----------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "RatioStudioLocal/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def do_GET(self):
        cleanup_expired()
        parsed = urlparse(self.path)
        path = parsed.path
        if path == "/api/health":
            return json_response(self, 200, {"ok": True, "ttlHours": VIDEO_TTL_HOURS})
        if path == "/api/me":
            user = current_user(self)
            return json_response(self, 200, {"user": user, "ttlHours": VIDEO_TTL_HOURS})
        if path == "/api/videos":
            user = current_user(self)
            if not user:
                return json_response(self, 401, {"error": "Not logged in"})
            with db() as conn:
                rows = conn.execute(
                    "SELECT id,name,mime,created_at,expires_at,length(data) AS size "
                    "FROM videos WHERE user_id=? ORDER BY id DESC", (user["id"],)).fetchall()
            return json_response(self, 200, {"videos": [dict(r) for r in rows]})
        if path.startswith("/api/video/"):
            vid = path.rsplit("/", 1)[-1]
            user = current_user(self)
            if not user:
                return json_response(self, 401, {"error": "Not logged in"})
            with db() as conn:
                row = conn.execute("SELECT mime,data FROM videos WHERE id=? AND user_id=?",
                                   (vid, user["id"])).fetchone()
            if not row:
                return json_response(self, 404, {"error": "Video not found or expired"})
            data = row["data"]
            self.send_response(200)
            self.send_header("Content-Type", row["mime"] or "video/webm")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return
        # static files
        if path == "/" or path == "/index.html":
            name = "index.html"
        else:
            name = path.lstrip("/")
        if name in STATIC_FILES:
            fp = os.path.join(BASE_DIR, name)
            if os.path.isfile(fp):
                ctype = mimetypes.guess_type(fp)[0] or "application/octet-stream"
                if name.endswith(".svg"):
                    ctype = "image/svg+xml"
                elif name.endswith(".ico"):
                    ctype = "image/x-icon"
                with open(fp, "rb") as f:
                    data = f.read()
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
        self.send_response(404)
        self.end_headers()

    def do_POST(self):
        cleanup_expired()
        parsed = urlparse(self.path)
        path = parsed.path
        body = read_json(self)

        if path == "/api/signup":
            username = str(body.get("username", "")).strip()
            password = str(body.get("password", ""))
            if len(username) < 3 or len(username) > 32:
                return json_response(self, 400, {"error": "Username must be 3-32 characters"})
            if len(password) < 4:
                return json_response(self, 400, {"error": "Password must be at least 4 characters"})
            with db() as conn:
                if conn.execute("SELECT 1 FROM users WHERE username=?", (username,)).fetchone():
                    return json_response(self, 409, {"error": "Username already taken"})
                cur = conn.execute("INSERT INTO users(username,pass_hash,created_at) VALUES(?,?,?)",
                                   (username, hash_password(password), now_iso()))
                uid = cur.lastrowid
            return json_response(self, 200, {"user": {"id": uid, "username": username}},
                                 cookie=set_session(uid))

        if path == "/api/login":
            username = str(body.get("username", "")).strip()
            password = str(body.get("password", ""))
            with db() as conn:
                row = conn.execute("SELECT id,pass_hash FROM users WHERE username=?", (username,)).fetchone()
            if not row or not verify_password(password, row["pass_hash"]):
                return json_response(self, 401, {"error": "Invalid username or password"})
            return json_response(self, 200, {"user": {"id": row["id"], "username": username}},
                                 cookie=set_session(row["id"]))

        if path == "/api/logout":
            token = get_cookie(self, "studio_session")
            if token:
                with db() as conn:
                    conn.execute("DELETE FROM sessions WHERE token=?", (token,))
            return json_response(self, 200, {"ok": True},
                cookie="studio_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")

        if path == "/api/videos":
            user = current_user(self)
            if not user:
                return json_response(self, 401, {"error": "Not logged in"})
            name = str(body.get("name", "video.webm"))[:120]
            data_url = str(body.get("dataUrl", ""))
            match = re.match(r"^data:([^;]+);base64,(.*)$", data_url, re.S)
            if not match:
                return json_response(self, 400, {"error": "Invalid video data"})
            mime, b64 = match.group(1), match.group(2)
            try:
                data = base64.b64decode(b64)
            except Exception:
                return json_response(self, 400, {"error": "Invalid base64 data"})
            if not data or len(data) > MAX_UPLOAD_BYTES:
                return json_response(self, 413, {"error": "Video too large (max 60 MB)"})
            with db() as conn:
                cur = conn.execute(
                    "INSERT INTO videos(user_id,name,mime,data,created_at,expires_at) VALUES(?,?,?,?,?,?)",
                    (user["id"], name, mime, data, now_iso(), expire_video()))
            return json_response(self, 200, {"id": cur.lastrowid, "expiresHours": VIDEO_TTL_HOURS})

        self.send_response(404)
        self.end_headers()

    def do_DELETE(self):
        cleanup_expired()
        parsed = urlparse(self.path)
        if parsed.path == "/api/videos":
            user = current_user(self)
            if not user:
                return json_response(self, 401, {"error": "Not logged in"})
            with db() as conn:
                conn.execute("DELETE FROM videos WHERE user_id=?", (user["id"],))
            return json_response(self, 200, {"ok": True})
        if parsed.path.startswith("/api/video/"):
            user = current_user(self)
            if not user:
                return json_response(self, 401, {"error": "Not logged in"})
            vid = parsed.path.rsplit("/", 1)[-1]
            with db() as conn:
                conn.execute("DELETE FROM videos WHERE id=? AND user_id=?", (vid, user["id"]))
            return json_response(self, 200, {"ok": True})
        self.send_response(404)
        self.end_headers()

def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "9000"))
    init_db()
    print("RatioStudio local server at http://localhost:%d/index.html" % port)
    print("Video library TTL: %d hours | DB: %s" % (VIDEO_TTL_HOURS, DB_PATH))
    try:
        ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")

if __name__ == "__main__":
    main()
