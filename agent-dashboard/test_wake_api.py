"""Unit tests for /api/wake/* endpoints and atomic command queue."""

from __future__ import annotations

import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

DASHBOARD_DIR = Path(__file__).resolve().parent
if str(DASHBOARD_DIR) not in sys.path:
    sys.path.insert(0, str(DASHBOARD_DIR))

import db_store  # noqa: E402
import server  # noqa: E402
import wake_store  # noqa: E402


class _FakeResult:
    def __init__(self, modified_count: int = 0):
        self.modified_count = modified_count


class _FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]):
        self._docs = list(docs)

    def sort(self, spec: list[tuple[str, int]]):
        key, direction = spec[0]
        self._docs.sort(key=lambda d: str(d.get(key) or ""), reverse=(direction < 0))
        return self

    def limit(self, n: int):
        self._docs = self._docs[:n]
        return self

    def __iter__(self):
        return iter(self._docs)


class _FakeCollection:
    def __init__(self):
        self._docs: dict[str, dict[str, Any]] = {}

    def create_index(self, *_args, **_kwargs):
        return None

    def _matches(self, doc: dict[str, Any], filt: dict[str, Any]) -> bool:
        for k, v in filt.items():
            if isinstance(v, dict):
                if "$gt" in v and not (str(doc.get(k) or "") > str(v["$gt"])):
                    return False
                if "$lte" in v and not (str(doc.get(k) or "") <= str(v["$lte"])):
                    return False
            else:
                if doc.get(k) != v:
                    return False
        return True

    def find_one(self, filt: dict[str, Any], projection: dict[str, int] | None = None):
        for doc in self._docs.values():
            if self._matches(doc, filt):
                copy = dict(doc)
                if projection and projection.get("_id") == 0:
                    copy.pop("_id", None)
                return copy
        return None

    def find(self, filt: dict[str, Any], projection: dict[str, int] | None = None):
        out = []
        for doc in self._docs.values():
            if self._matches(doc, filt):
                copy = dict(doc)
                if projection and projection.get("_id") == 0:
                    copy.pop("_id", None)
                out.append(copy)
        return _FakeCursor(out)

    def insert_one(self, doc: dict[str, Any]):
        key = str(doc["_id"])
        self._docs[key] = dict(doc)
        return None

    def update_one(self, filt: dict[str, Any], update: dict[str, Any], upsert: bool = False):
        key = str(filt.get("_id", ""))
        if key in self._docs:
            self._docs[key].update(update.get("$set", {}))
            return _FakeResult(1)
        if upsert and key:
            new_doc = {"_id": key}
            new_doc.update(update.get("$set", {}))
            self._docs[key] = new_doc
            return _FakeResult(1)
        return _FakeResult(0)

    def update_many(self, filt: dict[str, Any], update: dict[str, Any]):
        count = 0
        for doc in self._docs.values():
            if self._matches(doc, filt):
                doc.update(update.get("$set", {}))
                count += 1
        return _FakeResult(count)

    def find_one_and_update(
        self,
        filt: dict[str, Any],
        update: dict[str, Any],
        sort: list[tuple[str, int]] | None = None,
        return_document=None,
    ):
        matches = [d for d in self._docs.values() if self._matches(d, filt)]
        if not matches:
            return None
        if sort:
            key, direction = sort[0]
            matches.sort(key=lambda d: str(d.get(key) or ""), reverse=(direction < 0))
        target = matches[0]
        target.update(update.get("$set", {}))
        return dict(target)

    def count_documents(self, filt: dict[str, Any]) -> int:
        return sum(1 for d in self._docs.values() if self._matches(d, filt))


class _FakeDB:
    def __init__(self):
        self.wake_device = _FakeCollection()
        self.wake_commands = _FakeCollection()
        self.tasks = _FakeCollection()


class TestWakeAPI(unittest.TestCase):
    def setUp(self):
        self.fake_db = _FakeDB()
        self.fake_db.tasks.insert_one({"_id": "T-1", "status": "review"})
        self.fake_db.tasks.insert_one({"_id": "T-2", "status": "review"})
        self.fake_db.tasks.insert_one({"_id": "T-3", "status": "done"})
        self._orig_get_db = db_store.get_db
        self._orig_wake_idx = wake_store._indexes_ensured
        db_store.get_db = lambda: self.fake_db
        wake_store._indexes_ensured = False

        self._orig_env_wake = os.environ.get("WAKE_API_TOKEN")
        self._orig_env_write = os.environ.get("AGENT_DASHBOARD_WRITE_TOKEN")
        os.environ["WAKE_API_TOKEN"] = "unit-test-secret-wake-token"
        self.client = TestClient(server.app, raise_server_exceptions=False)

    def tearDown(self):
        db_store.get_db = self._orig_get_db
        wake_store._indexes_ensured = self._orig_wake_idx
        if self._orig_env_wake is None:
            os.environ.pop("WAKE_API_TOKEN", None)
        else:
            os.environ["WAKE_API_TOKEN"] = self._orig_env_wake
        if self._orig_env_write is None:
            os.environ.pop("AGENT_DASHBOARD_WRITE_TOKEN", None)
        else:
            os.environ["AGENT_DASHBOARD_WRITE_TOKEN"] = self._orig_env_write

    def test_requires_token_returns_401(self):
        self.assertEqual(self.client.get("/api/wake/status").status_code, 401)
        self.assertEqual(
            self.client.post("/api/wake/command", json={"action": "wake"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/wake/device/poll", json={}).status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/wake/device/ack", json={"cmdId": "WAKE-1", "ok": True}).status_code,
            401,
        )
        # Wrong token also 401
        self.assertEqual(
            self.client.get("/api/wake/status", headers={"X-Wake-Token": "wrong"}).status_code,
            401,
        )

    def test_command_poll_atomic_consume_and_ack_flow(self):
        headers = {"X-Wake-Token": "unit-test-secret-wake-token"}
        bearer = {"Authorization": "Bearer unit-test-secret-wake-token"}

        # Enqueue wake and lock commands
        r1 = self.client.post("/api/wake/command", json={"action": "wake"}, headers=headers)
        self.assertEqual(r1.status_code, 200)
        cmd1 = r1.json()["command"]
        self.assertEqual(cmd1["action"], "wake")
        self.assertEqual(cmd1["status"], "pending")

        r2 = self.client.post("/api/wake/command", json={"action": "lock"}, headers=bearer)
        self.assertEqual(r2.status_code, 200)
        cmd2 = r2.json()["command"]
        self.assertEqual(cmd2["action"], "lock")

        # First poll atomically consumes cmd1 only
        p1 = self.client.post(
            "/api/wake/device/poll",
            json={"deviceId": "atoms3u-main", "rssi": -55, "usbSuspended": True, "ledColor": "amber"},
            headers=headers,
        )
        self.assertEqual(p1.status_code, 200)
        p1_data = p1.json()
        self.assertEqual(p1_data["reviewCount"], 2)
        self.assertIsNotNone(p1_data["command"])
        self.assertEqual(p1_data["command"]["cmdId"], cmd1["cmdId"])
        self.assertEqual(p1_data["command"]["status"], "dispatched")

        # Second poll gets cmd2, never repeats cmd1
        p2 = self.client.post("/api/wake/device/poll", json={"deviceId": "atoms3u-main"}, headers=headers)
        self.assertEqual(p2.status_code, 200)
        self.assertEqual(p2.json()["command"]["cmdId"], cmd2["cmdId"])

        # Third poll gets None
        p3 = self.client.post("/api/wake/device/poll", json={"deviceId": "atoms3u-main"}, headers=headers)
        self.assertEqual(p3.status_code, 200)
        self.assertIsNone(p3.json()["command"])

        # Ack cmd1
        ack1 = self.client.post(
            "/api/wake/device/ack",
            json={"cmdId": cmd1["cmdId"], "ok": True, "message": "Sent USB remote wakeup + Left Shift"},
            headers=headers,
        )
        self.assertEqual(ack1.status_code, 200)
        self.assertEqual(ack1.json()["command"]["status"], "success")

        # Status shows device online + reviewCount + recentCommands
        st = self.client.get("/api/wake/status", headers=headers)
        self.assertEqual(st.status_code, 200)
        st_data = st.json()
        self.assertTrue(st_data["online"])
        self.assertEqual(st_data["reviewCount"], 2)
        self.assertEqual(st_data["device"]["rssi"], -55)
        self.assertEqual(len(st_data["recentCommands"]), 2)

    def test_ttl_expiry_and_15s_online_window(self):
        t0 = datetime(2026, 12, 25, 10, 0, 0, tzinfo=timezone(timedelta(hours=8)))
        wake_store.poll_wake_device(db=self.fake_db, now_dt=t0)
        res = wake_store.enqueue_wake_command("wake", db=self.fake_db, now_dt=t0)
        cmd_id = res["command"]["cmdId"]

        # Within 15s -> online
        st_online = wake_store.get_wake_status(db=self.fake_db, now_dt=t0 + timedelta(seconds=10))
        self.assertTrue(st_online["online"])

        # After 16s -> offline
        st_offline = wake_store.get_wake_status(db=self.fake_db, now_dt=t0 + timedelta(seconds=16))
        self.assertFalse(st_offline["online"])

        # After 61s -> command expired, poll returns None
        p_exp = wake_store.poll_wake_device(db=self.fake_db, now_dt=t0 + timedelta(seconds=61))
        self.assertIsNone(p_exp["command"])
        cmd_doc = self.fake_db.wake_commands.find_one({"_id": cmd_id})
        self.assertEqual(cmd_doc["status"], "expired")

    def test_sleep_command_enqueue_poll_ack_and_invalid_action(self):
        headers = {"X-Wake-Token": "unit-test-secret-wake-token"}

        # Unsupported action returns 400
        bad = self.client.post("/api/wake/command", json={"action": "reboot"}, headers=headers)
        self.assertEqual(bad.status_code, 400)

        # Enqueue sleep command
        res = self.client.post("/api/wake/command", json={"action": "sleep"}, headers=headers)
        self.assertEqual(res.status_code, 200)
        cmd = res.json()["command"]
        self.assertEqual(cmd["action"], "sleep")
        self.assertEqual(cmd["status"], "pending")

        # Device poll claims sleep command and reports v1.2.0 firmware
        polled = self.client.post(
            "/api/wake/device/poll",
            json={"deviceId": "atoms3u-main", "firmwareVersion": "1.2.0", "rssi": -52, "usbSuspended": False},
            headers=headers,
        )
        self.assertEqual(polled.status_code, 200)
        polled_data = polled.json()
        self.assertIsNotNone(polled_data["command"])
        self.assertEqual(polled_data["command"]["cmdId"], cmd["cmdId"])
        self.assertEqual(polled_data["command"]["action"], "sleep")
        self.assertEqual(polled_data["command"]["status"], "dispatched")

        # Device acks sleep command before triggering HID sleep
        ack = self.client.post(
            "/api/wake/device/ack",
            json={
                "cmdId": cmd["cmdId"],
                "ok": True,
                "message": "已送出硬體系統睡眠鍵，PC 即將進入睡眠",
                "deviceId": "atoms3u-main",
                "usbSuspended": False,
                "ledColor": "blue",
            },
            headers=headers,
        )
        self.assertEqual(ack.status_code, 200)
        ack_cmd = ack.json()["command"]
        self.assertEqual(ack_cmd["status"], "success")
        self.assertEqual(ack_cmd["action"], "sleep")
        self.assertIn("睡眠", ack_cmd["resultMessage"])

        # Status reflects v1.2.0 and sleep command history
        st = self.client.get("/api/wake/status", headers=headers)
        self.assertEqual(st.status_code, 200)
        st_data = st.json()
        self.assertTrue(st_data["online"])
        self.assertEqual(st_data["device"]["firmwareVersion"], "1.2.0")
        self.assertEqual(st_data["lastCommand"]["cmdId"], cmd["cmdId"])
        self.assertEqual(st_data["lastCommand"]["action"], "sleep")
        self.assertEqual(st_data["lastCommand"]["status"], "success")


if __name__ == "__main__":
    unittest.main()
