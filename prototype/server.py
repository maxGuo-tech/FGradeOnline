# -*- coding: utf-8 -*-
"""F GRADE local player database server.

Serves the project folder and a tiny JSON API so the editor/game no longer
depend on browser localStorage (which is cleared by browser cleanup tools and
is scoped to a changing host:port).

Run:  python server.py
Open: http://127.0.0.1:8787/prototype/player-editor.html
"""
import json
import os
import shutil
import sys
import threading
import time
import webbrowser
from datetime import datetime
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DB_PATH = os.path.join(HERE, "players-db.json")
ALBUM_SNAPSHOT = os.path.join(HERE, "album-snapshot.js")
BACKUP_DIR = os.path.join(HERE, "backups")
PORT = 8787
URL = f"http://127.0.0.1:{PORT}/prototype/player-editor.html?v=20261115b"


def read_db():
    try:
        with open(DB_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def write_db(data):
    if not isinstance(data, dict) or not isinstance(data.get("players"), list):
        raise ValueError("players must be a list")
    os.makedirs(BACKUP_DIR, exist_ok=True)
    if os.path.exists(DB_PATH):
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        try:
            shutil.copy2(DB_PATH, os.path.join(BACKUP_DIR, f"auto-{stamp}.json"))
        except Exception:
            pass
    tmp = DB_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DB_PATH)
    try:
        snap = "window.FGRADE_ALBUM_SNAPSHOT = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
        with open(ALBUM_SNAPSHOT, "w", encoding="utf-8") as f:
            f.write(snap)
    except Exception:
        pass
    # keep only the newest 30 automatic backups
    try:
        files = sorted(
            [p for p in os.listdir(BACKUP_DIR) if p.startswith("auto-")],
            reverse=True,
        )
        for old in files[30:]:
            os.remove(os.path.join(BACKUP_DIR, old))
    except Exception:
        pass


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Avoid stale HTML/JS after edits.
        pth = urlparse(self.path).path
        if pth.endswith((".html", ".js", ".css", ".json")) or pth.startswith("/api/"):
            self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/api/players":
            db = read_db()
            if db is None:
                return self._json(404, {"error": "players-db.json not found"})
            return self._json(200, db)
        if urlparse(self.path).path == "/api/health":
            return self._json(200, {"ok": True, "db": os.path.exists(DB_PATH)})
        if urlparse(self.path).path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/prototype/player-editor.html")
            self.end_headers()
            return
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/players":
            return self._json(404, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            data = json.loads(raw.decode("utf-8"))
            write_db(data)
            return self._json(200, {"ok": True, "count": len(data.get("players", [])), "savedAt": data.get("updatedAt")})
        except Exception as exc:
            return self._json(400, {"error": str(exc)})

    def log_message(self, fmt, *args):
        # quieter console, but keep errors
        if args and str(args[0]).startswith(("4", "5")):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def open_browser():
    time.sleep(0.8)
    try:
        webbrowser.open(URL)
    except Exception:
        pass


def disable_quickedit():
    """Windows QuickEdit pauses the server when text is selected in the console."""
    if os.name != "nt":
        return
    try:
        import ctypes
        kernel = ctypes.windll.kernel32
        handle = kernel.GetStdHandle(-10)
        mode = ctypes.c_uint()
        if kernel.GetConsoleMode(handle, ctypes.byref(mode)):
            kernel.SetConsoleMode(handle, (mode.value | 0x0080) & ~0x0040)
    except Exception:
        pass


def main():
    disable_quickedit()
    os.makedirs(BACKUP_DIR, exist_ok=True)
    try:
        if os.path.exists(DB_PATH):
            with open(DB_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            snap = "window.FGRADE_ALBUM_SNAPSHOT = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
            with open(ALBUM_SNAPSHOT, "w", encoding="utf-8") as f:
                f.write(snap)
    except Exception:
        pass
    threading.Thread(target=open_browser, daemon=True).start()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError as exc:
        print("")
        print("  Port %d is already in use. The player database server is probably" % PORT)
        print("  already running, so this window is just a second copy.")
        print("  Opening the editor in your browser: %s" % URL)
        print("  If the editor does not load, close the program using port %d." % PORT)
        print("")
        try:
            webbrowser.open(URL)
        except Exception:
            pass
        return
    print("")
    print("  F GRADE 球员数据库服务已启动")
    print("  编辑器:", URL)
    print("  比赛页: http://127.0.0.1:%d/prototype/v6.html" % PORT)
    print("  数据库:", DB_PATH)
    print("  关闭这个窗口即停止服务（数据已写入 players-db.json）")
    print("")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
