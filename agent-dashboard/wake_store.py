"""MongoDB persistence and atomic command queue for M5Stack AtomS3U Remote Wake."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from pymongo import ASCENDING, DESCENDING, ReturnDocument

import db_store

TAIPEI_TZ = timezone(timedelta(hours=8))
DEFAULT_DEVICE_ID = "atoms3u-main"
HEARTBEAT_ONLINE_SECONDS = 15
COMMAND_TTL_SECONDS = 60

VALID_WAKE_ACTIONS = {"wake", "lock", "sleep", "led_test", "sync_led"}
VALID_LED_COLORS = {"purple", "green", "blue", "off", "amber"}

_indexes_ensured = False


def _now_dt() -> datetime:
    return datetime.now(TAIPEI_TZ)


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def _display(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def _parse_iso(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        dt = datetime.fromisoformat(str(val))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TAIPEI_TZ)
        return dt
    except Exception:
        return None


def ensure_wake_indexes(db=None) -> None:
    global _indexes_ensured
    if db is None and _indexes_ensured:
        return
    target_db = db if db is not None else db_store.get_db()
    target_db.wake_commands.create_index([("status", ASCENDING), ("createdAtIso", ASCENDING)])
    target_db.wake_commands.create_index([("createdAtIso", DESCENDING)])
    if db is None:
        _indexes_ensured = True


def _expire_stale_commands(target_db, now_dt: datetime) -> int:
    now_iso = _iso(now_dt)
    res = target_db.wake_commands.update_many(
        {"status": "pending", "expiresAtIso": {"$lte": now_iso}},
        {
            "$set": {
                "status": "expired",
                "ackedAtIso": now_iso,
                "ackedAt": _display(now_dt),
                "resultMessage": "指令超過 60 秒未被裝置領取（AtomS3U 可能未上線）",
            }
        },
    )
    return int(getattr(res, "modified_count", 0))


def _serialize_command(doc: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if not doc:
        return None
    return {
        "cmdId": doc.get("cmdId", ""),
        "action": doc.get("action", ""),
        "color": doc.get("color", ""),
        "status": doc.get("status", ""),
        "createdAt": doc.get("createdAt", ""),
        "createdAtIso": doc.get("createdAtIso", ""),
        "expiresAtIso": doc.get("expiresAtIso", ""),
        "dispatchedAtIso": doc.get("dispatchedAtIso"),
        "ackedAt": doc.get("ackedAt"),
        "ackedAtIso": doc.get("ackedAtIso"),
        "resultMessage": doc.get("resultMessage", ""),
        "source": doc.get("source", "web"),
    }


def _count_review_tasks(target_db) -> int:
    return int(target_db.tasks.count_documents({"status": "review"}))


def get_wake_status(
    *,
    db=None,
    device_id: str = DEFAULT_DEVICE_ID,
    now_dt: Optional[datetime] = None,
) -> dict[str, Any]:
    target_db = db if db is not None else db_store.get_db()
    ensure_wake_indexes(target_db)
    cur_dt = now_dt or _now_dt()
    _expire_stale_commands(target_db, cur_dt)

    dev_doc = target_db.wake_device.find_one({"_id": device_id}, {"_id": 0}) or {}
    hb_dt = _parse_iso(dev_doc.get("lastHeartbeatIso"))
    seconds_ago: Optional[int] = None
    online = False
    if hb_dt is not None:
        diff = (cur_dt - hb_dt).total_seconds()
        seconds_ago = max(0, int(round(diff)))
        online = diff <= HEARTBEAT_ONLINE_SECONDS

    recent_docs = list(
        target_db.wake_commands.find({}, {"_id": 0})
        .sort([("createdAtIso", DESCENDING)])
        .limit(5)
    )
    recent = [_serialize_command(d) for d in recent_docs if d]
    last_cmd = recent[0] if recent else None

    return {
        "ok": True,
        "online": online,
        "heartbeatWindowSec": HEARTBEAT_ONLINE_SECONDS,
        "reviewCount": _count_review_tasks(target_db),
        "device": {
            "deviceId": dev_doc.get("deviceId") or device_id,
            "lastHeartbeatAt": dev_doc.get("lastHeartbeatAt") or "尚未連線",
            "lastHeartbeatIso": dev_doc.get("lastHeartbeatIso"),
            "secondsAgo": seconds_ago,
            "rssi": dev_doc.get("rssi"),
            "usbSuspended": dev_doc.get("usbSuspended"),
            "ledColor": dev_doc.get("ledColor") or "off",
            "firmwareVersion": dev_doc.get("firmwareVersion") or "",
            "uptimeSec": dev_doc.get("uptimeSec"),
        },
        "lastCommand": last_cmd,
        "recentCommands": recent,
    }


def enqueue_wake_command(
    action: str,
    *,
    color: str = "",
    source: str = "web",
    db=None,
    now_dt: Optional[datetime] = None,
) -> dict[str, Any]:
    clean_action = (action or "").strip().lower()
    if clean_action not in VALID_WAKE_ACTIONS:
        raise ValueError(f"Unsupported wake action: {action}")

    clean_color = (color or "").strip().lower()
    if clean_action == "led_test":
        if not clean_color:
            clean_color = "purple"
        if clean_color not in VALID_LED_COLORS:
            raise ValueError(f"Unsupported LED color: {color}")
    elif clean_color and clean_color not in VALID_LED_COLORS:
        raise ValueError(f"Unsupported LED color: {color}")

    target_db = db if db is not None else db_store.get_db()
    ensure_wake_indexes(target_db)
    cur_dt = now_dt or _now_dt()
    _expire_stale_commands(target_db, cur_dt)

    cmd_id = f"WAKE-{uuid.uuid4().hex[:8].upper()}"
    doc = {
        "_id": cmd_id,
        "cmdId": cmd_id,
        "action": clean_action,
        "color": clean_color,
        "status": "pending",
        "createdAtIso": _iso(cur_dt),
        "createdAt": _display(cur_dt),
        "expiresAtIso": _iso(cur_dt + timedelta(seconds=COMMAND_TTL_SECONDS)),
        "dispatchedAtIso": None,
        "ackedAtIso": None,
        "ackedAt": None,
        "resultMessage": "",
        "source": (source or "web").strip()[:24],
    }
    target_db.wake_commands.insert_one(doc)
    return {"ok": True, "command": _serialize_command(doc)}


def poll_wake_device(
    *,
    device_id: str = DEFAULT_DEVICE_ID,
    firmware_version: str = "",
    rssi: Optional[int] = None,
    usb_suspended: Optional[bool] = None,
    led_color: str = "",
    uptime_sec: Optional[int] = None,
    client_ip: str = "",
    db=None,
    now_dt: Optional[datetime] = None,
) -> dict[str, Any]:
    target_db = db if db is not None else db_store.get_db()
    ensure_wake_indexes(target_db)
    cur_dt = now_dt or _now_dt()
    now_iso = _iso(cur_dt)

    clean_device_id = (device_id or DEFAULT_DEVICE_ID).strip()[:64] or DEFAULT_DEVICE_ID
    device_update: dict[str, Any] = {
        "deviceId": clean_device_id,
        "lastHeartbeatIso": now_iso,
        "lastHeartbeatAt": _display(cur_dt),
    }
    if firmware_version:
        device_update["firmwareVersion"] = firmware_version.strip()[:32]
    if rssi is not None:
        device_update["rssi"] = int(rssi)
    if usb_suspended is not None:
        device_update["usbSuspended"] = bool(usb_suspended)
    if led_color and led_color.strip().lower() in VALID_LED_COLORS:
        device_update["ledColor"] = led_color.strip().lower()
    if uptime_sec is not None:
        device_update["uptimeSec"] = max(0, int(uptime_sec))
    if client_ip:
        device_update["lastIp"] = client_ip.strip()[:64]

    target_db.wake_device.update_one(
        {"_id": clean_device_id},
        {"$set": device_update},
        upsert=True,
    )

    _expire_stale_commands(target_db, cur_dt)

    claimed = target_db.wake_commands.find_one_and_update(
        {"status": "pending", "expiresAtIso": {"$gt": now_iso}},
        {"$set": {"status": "dispatched", "dispatchedAtIso": now_iso}},
        sort=[("createdAtIso", ASCENDING)],
        return_document=ReturnDocument.AFTER,
    )

    return {
        "ok": True,
        "serverTime": _display(cur_dt),
        "reviewCount": _count_review_tasks(target_db),
        "command": _serialize_command(claimed),
    }


def ack_wake_command(
    cmd_id: str,
    *,
    ok: bool = True,
    message: str = "",
    device_id: str = DEFAULT_DEVICE_ID,
    usb_suspended: Optional[bool] = None,
    led_color: str = "",
    db=None,
    now_dt: Optional[datetime] = None,
) -> dict[str, Any]:
    clean_id = (cmd_id or "").strip()
    if not clean_id:
        raise ValueError("cmdId is required")

    target_db = db if db is not None else db_store.get_db()
    ensure_wake_indexes(target_db)
    cur_dt = now_dt or _now_dt()
    now_iso = _iso(cur_dt)

    updates = {
        "status": "success" if ok else "failed",
        "ackedAtIso": now_iso,
        "ackedAt": _display(cur_dt),
        "resultMessage": (message or ("已執行完成" if ok else "執行失敗")).strip()[:240],
    }
    updated = target_db.wake_commands.find_one_and_update(
        {"_id": clean_id},
        {"$set": updates},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise KeyError(f"Command not found: {clean_id}")

    dev_updates: dict[str, Any] = {
        "deviceId": (device_id or DEFAULT_DEVICE_ID).strip()[:64] or DEFAULT_DEVICE_ID,
        "lastHeartbeatIso": now_iso,
        "lastHeartbeatAt": _display(cur_dt),
    }
    if usb_suspended is not None:
        dev_updates["usbSuspended"] = bool(usb_suspended)
    if led_color and led_color.strip().lower() in VALID_LED_COLORS:
        dev_updates["ledColor"] = led_color.strip().lower()
    target_db.wake_device.update_one(
        {"_id": dev_updates["deviceId"]},
        {"$set": dev_updates},
        upsert=True,
    )

    return {"ok": True, "command": _serialize_command(updated)}
