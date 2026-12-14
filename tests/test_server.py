"""Tests for the local server API. Starts its own server on an ephemeral port."""
import base64
import http.cookiejar
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SERVER = os.path.join(ROOT, "server.py")


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.port = free_port()
        cls.tmpdir = tempfile.mkdtemp()
        env = os.environ.copy()
        env["VIDEO_TTL_HOURS"] = "1"
        # point DB at a temp file by running from a temp copy of server.py
        with open(SERVER, "r", encoding="utf-8") as f:
            src = f.read()
        src = src.replace(
            'DB_PATH = os.path.join(BASE_DIR, "studio.db")',
            'DB_PATH = %r' % os.path.join(cls.tmpdir, "test.db"),
        )
        cls.tmpserver = os.path.join(cls.tmpdir, "server.py")
        with open(cls.tmpserver, "w", encoding="utf-8") as f:
            f.write(src)
        env = os.environ.copy()
        env["VIDEO_TTL_HOURS"] = "1"
        cls.proc = subprocess.Popen(
            [sys.executable, cls.tmpserver, str(cls.port)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env,
        )
        cls.base = "http://127.0.0.1:%d" % cls.port
        for _ in range(50):
            try:
                urllib.request.urlopen(cls.base + "/api/health", timeout=0.5).read()
                break
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        try:
            cls.proc.wait(timeout=3)
        except Exception:
            cls.proc.kill()

    def client(self):
        return urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, opener, path, data=None, method=None, raw=False):
        body = json.dumps(data).encode() if data is not None else None
        headers = {"Content-Type": "application/json"} if body else {}
        req = urllib.request.Request(self.base + path, data=body, headers=headers, method=method)
        try:
            with opener.open(req) as resp:
                content = resp.read()
                return resp.status, (content if raw else json.loads(content.decode()))
        except urllib.error.HTTPError as e:
            content = e.read()
            return e.code, (content if raw else json.loads(content.decode()))

    def test_health(self):
        c = self.client()
        status, data = self.call(c, "/api/health")
        self.assertEqual(status, 200)
        self.assertTrue(data["ok"])
        self.assertEqual(data["ttlHours"], 1)

    def test_signup_login_logout(self):
        c = self.client()
        status, data = self.call(c, "/api/signup", {"username": "alice", "password": "secret"})
        self.assertEqual(status, 200)
        self.assertEqual(data["user"]["username"], "alice")
        status, me = self.call(c, "/api/me")
        self.assertEqual(me["user"]["username"], "alice")
        self.call(c, "/api/logout", {})
        status, me = self.call(c, "/api/me")
        self.assertIsNone(me["user"])
        status, data = self.call(c, "/api/login", {"username": "alice", "password": "secret"})
        self.assertEqual(status, 200)
        status, data = self.call(c, "/api/login", {"username": "alice", "password": "wrong"})
        self.assertEqual(status, 401)

    def test_duplicate_signup_rejected(self):
        c = self.client()
        self.call(c, "/api/signup", {"username": "bob", "password": "secret"})
        status, data = self.call(c, "/api/signup", {"username": "bob", "password": "secret"})
        self.assertEqual(status, 409)

    def test_video_crud_and_isolation(self):
        alice = self.client()
        self.call(alice, "/api/signup", {"username": "crud_a", "password": "secret"})
        data_url = "data:video/webm;base64," + base64.b64encode(b"fake-webm-bytes").decode()
        status, res = self.call(alice, "/api/videos", {"name": "a.webm", "dataUrl": data_url})
        self.assertEqual(status, 200)
        vid = res["id"]
        status, listing = self.call(alice, "/api/videos")
        self.assertEqual(len(listing["videos"]), 1)
        status, raw = self.call(alice, "/api/video/%d" % vid, raw=True)
        self.assertEqual(status, 200)
        self.assertEqual(raw, b"fake-webm-bytes")
        # another user cannot see/delete alice's video
        bob = self.client()
        self.call(bob, "/api/signup", {"username": "crud_b", "password": "secret"})
        status, listing = self.call(bob, "/api/videos")
        self.assertEqual(len(listing["videos"]), 0)
        status, _ = self.call(bob, "/api/video/%d" % vid, raw=True)
        self.assertEqual(status, 404)
        status, _ = self.call(bob, "/api/video/%d" % vid, method="DELETE")
        self.assertEqual(status, 200)  # no-op, still alice's video
        status, listing = self.call(alice, "/api/videos")
        self.assertEqual(len(listing["videos"]), 1)
        # clear all
        status, _ = self.call(alice, "/api/videos", method="DELETE")
        self.assertEqual(status, 200)
        status, listing = self.call(alice, "/api/videos")
        self.assertEqual(len(listing["videos"]), 0)

    def test_upload_requires_auth(self):
        c = self.client()
        status, _ = self.call(c, "/api/videos", {"name": "x", "dataUrl": "data:x;base64,AA"})
        self.assertEqual(status, 401)


if __name__ == "__main__":
    unittest.main(verbosity=2)
