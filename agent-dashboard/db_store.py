"""Local MongoDB persistence, cache sync, and Windows Toast notifier for Agent Dashboard."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import subprocess
import urllib.error
import urllib.request
import uuid
import xml.sax.saxutils as xml_utils
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from pymongo import ASCENDING, DESCENDING, MongoClient

BASE_DIR = Path(__file__).resolve().parent
JSON_CACHE_PATH = BASE_DIR / "dashboard-data.json"
JS_CACHE_PATH = BASE_DIR / "dashboard-data.js"
REPORTS_DIR = BASE_DIR / "reports"

MONGO_URI = os.environ.get("AGENT_DASHBOARD_MONGO_URI", "mongodb://127.0.0.1:27017")
DB_NAME = os.environ.get("AGENT_DASHBOARD_DB", "agent_dashboard")
STORAGE_LABEL = os.environ.get("AGENT_DASHBOARD_STORAGE_LABEL", "local")
NO_FILE_CACHE = os.environ.get("AGENT_DASHBOARD_NO_FILE_CACHE", "0") == "1"
TAIPEI_TZ = timezone(timedelta(hours=8))

STATUS_LABELS = {
    "todo": "待辦",
    "in_progress": "進行中",
    "review": "待審核",
    "blocked": "卡關／待核准",
    "done": "已完成",
    "working": "作業中",
    "idle": "待機",
}

VALID_TASK_STATUSES = {"todo", "in_progress", "review", "blocked", "done"}
VALID_AGENT_STATUSES = {"working", "idle", "blocked", "done"}
VALID_PRIORITIES = {"P0", "P1", "P2"}
VALID_DISPATCH_STATES = {"manual", "queued", "dispatched"}
VALID_RETRO_CATEGORIES = {"good", "improve", "tryNext"}
VALID_TASK_SIZES = {"S", "M", "L"}
VALID_CLIENT_TYPES = {"antigravity", "claude-code", "github-copilot", "cli", "web"}
DEFAULT_LEASE_MINUTES = 30
DEVICE_ONLINE_MINUTES = 15
DEFAULT_MEMBERS = [
    {"id": "frank", "name": "Frank", "role": "PO / 工頭", "color": "#0EA5E9", "active": True},
]
_MEMBER_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,31}$")
_DEVICE_ID_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$")
PRIORITY_RANK = {"P0": 0, "P1": 1, "P2": 2}
SPRINT_ANCHOR_DATE = datetime(2026, 11, 16, tzinfo=TAIPEI_TZ).date()
SPRINT_LENGTH_DAYS = 14
VALID_GOAL_STATUSES = {"planned", "in_progress", "achieved"}
VALID_INQUIRY_TOPICS = {
    "course-feedback",
    "tech-exchange",
    "reading-notes",
    "workshop-refactor",
    "workshop-agent",
    "pilot-advisory",
    "retainer",
    "other",
}
INQUIRY_TOPIC_LABELS = {
    "course-feedback": "課程內容回饋與勘誤建議",
    "tech-exchange": "AI Agent／系統重構技術交流",
    "reading-notes": "讀書方法／筆記整理交流",
    "workshop-refactor": "技術分享｜Legacy AI 重構交流",
    "workshop-agent": "技術分享｜AI Agent 與 Claude Code 交流",
    "pilot-advisory": "系統架構重構實務交流",
    "retainer": "AI 工作流經驗交流",
    "other": "其他交流與留言",
}
VALID_INQUIRY_STATUSES = {"new", "contacted", "qualified", "archived"}
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

_client: Optional[MongoClient] = None


def now_display() -> str:
    return datetime.now(TAIPEI_TZ).strftime("%Y-%m-%d %H:%M")


def now_hhmm() -> str:
    return datetime.now(TAIPEI_TZ).strftime("%H:%M")


def now_iso() -> str:
    return datetime.now(TAIPEI_TZ).isoformat(timespec="seconds")


def now_iso_plus(minutes: int) -> str:
    return (datetime.now(TAIPEI_TZ) + timedelta(minutes=minutes)).isoformat(timespec="seconds")


def _hash_token(plain: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.sha256(f"{salt}:{plain}".encode("utf-8")).hexdigest()
    return f"{salt}${digest}"


def _verify_token_hash(plain: str, stored: str) -> bool:
    if not plain or not stored or "$" not in stored:
        return False
    salt, expected = stored.split("$", 1)
    computed = hashlib.sha256(f"{salt}:{plain}".encode("utf-8")).hexdigest()
    return hmac.compare_digest(computed, expected)


def _is_device_online(last_seen_iso: Optional[str], ref_dt: Optional[datetime] = None) -> bool:
    if not last_seen_iso:
        return False
    try:
        dt = datetime.fromisoformat(str(last_seen_iso))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TAIPEI_TZ)
        now_dt = ref_dt or datetime.now(TAIPEI_TZ)
        return (now_dt - dt) <= timedelta(minutes=DEVICE_ONLINE_MINUTES)
    except Exception:
        return False


def _is_lease_expired(lease_iso: Optional[str], ref_dt: Optional[datetime] = None) -> bool:
    if not lease_iso:
        return False
    try:
        dt = datetime.fromisoformat(str(lease_iso))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TAIPEI_TZ)
        now_dt = ref_dt or datetime.now(TAIPEI_TZ)
        return dt <= now_dt
    except Exception:
        return False


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
    return _client


def get_db():
    return get_client()[DB_NAME]


def ensure_indexes() -> None:
    db = get_db()
    db.agents.create_index([("order", ASCENDING)])
    db.tasks.create_index([("status", ASCENDING), ("order", ASCENDING)])
    db.tasks.create_index([("agentId", ASCENDING)])
    db.tasks.create_index([("assigneeId", ASCENDING)])
    db.tasks.create_index([("updatedAt", DESCENDING)])
    db.members.create_index([("order", ASCENDING)])
    db.devices.create_index([("memberId", ASCENDING), ("lastSeenIso", DESCENDING)])
    db.activity_logs.create_index([("seq", DESCENDING)])
    db.jarvis_checks.create_index([("seq", DESCENDING)])
    db.sprint_meta.create_index([("updatedAt", DESCENDING)])
    db.portfolio_inquiries.create_index([("createdAt", DESCENDING)])
    db.portfolio_inquiries.create_index([("status", ASCENDING), ("createdAt", DESCENDING)])


def current_sprint_info(ref_dt: Optional[datetime] = None) -> dict[str, Any]:
    """Compute canonical 2-week Sprint window (Mon–next Sun) anchored at 2026-11-16."""
    today = (ref_dt or datetime.now(TAIPEI_TZ)).date()
    sprint_index = (today - SPRINT_ANCHOR_DATE).days // SPRINT_LENGTH_DAYS
    start_date = SPRINT_ANCHOR_DATE + timedelta(days=sprint_index * SPRINT_LENGTH_DAYS)
    end_date = start_date + timedelta(days=SPRINT_LENGTH_DAYS - 1)
    y1, w1, _ = start_date.isocalendar()
    y2, w2, _ = end_date.isocalendar()
    sprint_id = f"S-{y1}W{w1:02d}-{w2:02d}" if y1 == y2 else f"S-{y1}W{w1:02d}-{y2 % 100:02d}W{w2:02d}"
    days_left = max(0, (end_date - today).days + 1) if today <= end_date else 0
    return {
        "sprintId": sprint_id,
        "startDate": start_date.strftime("%Y-%m-%d"),
        "endDate": end_date.strftime("%Y-%m-%d"),
        "rangeLabel": f"{start_date.strftime('%m/%d')} (一) - {end_date.strftime('%m/%d')} (日) · 2週",
        "daysLeft": days_left,
        "lengthDays": SPRINT_LENGTH_DAYS,
        "sprintNumber": sprint_index + 1,
    }


def _days_left_for_range(end_date_str: str, ref_dt: Optional[datetime] = None) -> int:
    today = (ref_dt or datetime.now(TAIPEI_TZ)).date()
    try:
        end_d = datetime.strptime(str(end_date_str or "")[:10], "%Y-%m-%d").date()
    except ValueError:
        return 0
    return max(0, (end_d - today).days + 1) if today <= end_d else 0


def _sanitize_links(links: Any) -> list[dict[str, str]]:
    clean: list[dict[str, str]] = []
    if not isinstance(links, list):
        return clean
    for item in links:
        if not isinstance(item, dict):
            continue
        url = str(item.get("url", "") or "").strip()
        label = str(item.get("label", "") or "").strip() or url
        if not url:
            continue
        is_relative = url.startswith("/") and not url.startswith("//")
        is_http = url.startswith("https://") or url.startswith("http://")
        if not (is_relative or is_http):
            continue
        clean.append({"label": label[:80], "url": url[:300]})
    return clean


def _normalize_goal_item(raw: Any, fallback_idx: int = 1) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title", "") or "").strip()
    if not title:
        return None
    status = str(raw.get("status", "in_progress") or "in_progress").strip()
    if status not in VALID_GOAL_STATUSES:
        status = "in_progress"
    gid = str(raw.get("id", "") or f"G-{fallback_idx:02d}").strip()
    return {
        "id": gid[:24],
        "title": title[:160],
        "poRequest": str(raw.get("poRequest", "") or "").strip()[:300],
        "status": status,
        "dateLabel": str(raw.get("dateLabel", "") or "").strip()[:40],
        "at": str(raw.get("at", "") or "").strip()[:32],
    }


def _normalize_increment_item(raw: Any, fallback_idx: int = 1) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title", "") or "").strip()
    if not title:
        return None
    deliverables = [
        str(d).strip()[:200]
        for d in (raw.get("deliverables") or [])
        if str(d).strip()
    ]
    task_ids = [
        str(t).strip()[:24]
        for t in (raw.get("taskIds") or [])
        if str(t).strip()
    ]
    inc_id = str(raw.get("id", "") or f"INC-{fallback_idx:02d}").strip()
    return {
        "id": inc_id[:32],
        "goalId": str(raw.get("goalId", "") or "").strip()[:24],
        "title": title[:160],
        "summary": str(raw.get("summary", "") or "").strip()[:600],
        "deliverables": deliverables,
        "links": _sanitize_links(raw.get("links")),
        "taskIds": task_ids,
        "dateLabel": str(raw.get("dateLabel", "") or "").strip()[:40],
        "at": str(raw.get("at", "") or "").strip()[:32],
    }


def _format_sprint_doc(doc: dict[str, Any], default_info: dict[str, Any]) -> dict[str, Any]:
    sid = str(doc.get("sprintId") or default_info["sprintId"]).strip()
    start_date = str(doc.get("startDate") or default_info["startDate"]).strip()
    end_date = str(doc.get("endDate") or default_info["endDate"]).strip()
    range_label = str(doc.get("rangeLabel") or default_info["rangeLabel"]).strip()
    length_days = int(doc.get("lengthDays") or default_info.get("lengthDays") or SPRINT_LENGTH_DAYS)
    retro = doc.get("retro") if isinstance(doc.get("retro"), dict) else {}

    goals: list[dict[str, Any]] = []
    for idx, g in enumerate(doc.get("goals") or [], start=1):
        norm_g = _normalize_goal_item(g, idx)
        if norm_g:
            goals.append(norm_g)

    increments: list[dict[str, Any]] = []
    for idx, inc in enumerate(doc.get("increments") or [], start=1):
        norm_inc = _normalize_increment_item(inc, idx)
        if norm_inc:
            increments.append(norm_inc)

    achieved_cnt = sum(1 for g in goals if g["status"] == "achieved")
    goal_text = str(doc.get("goal", "") or "").strip()
    if not goal_text and goals:
        goal_text = f"共 {len(goals)} 項 PO 目標（已達成 {achieved_cnt} 項）"

    return {
        "sprintId": sid,
        "startDate": start_date,
        "endDate": end_date,
        "rangeLabel": range_label,
        "lengthDays": length_days,
        "daysLeft": _days_left_for_range(end_date),
        "goal": goal_text,
        "goals": goals,
        "retro": {
            "good": list(retro.get("good") or []),
            "improve": list(retro.get("improve") or []),
            "tryNext": list(retro.get("tryNext") or []),
        },
        "increments": increments,
        "goalCount": len(goals),
        "achievedGoalCount": achieved_cnt,
        "incrementCount": len(increments),
        "updatedAt": str(doc.get("updatedAt", "") or ""),
    }


def get_sprint_state(db=None, sprint_id: Optional[str] = None) -> dict[str, Any]:
    db = db if db is not None else get_db()
    info = current_sprint_info()
    sid = (sprint_id or info["sprintId"]).strip()
    doc = db.sprint_meta.find_one({"_id": sid}, {"_id": 0}) or {"sprintId": sid}
    return _format_sprint_doc(doc, info)


def list_sprints(db=None) -> list[dict[str, Any]]:
    db = db if db is not None else get_db()
    info = current_sprint_info()
    docs = list(db.sprint_meta.find({}, {"_id": 0}))
    by_id: dict[str, dict[str, Any]] = {}
    for d in docs:
        sid = str(d.get("sprintId") or "").strip()
        if sid:
            by_id[sid] = _format_sprint_doc(d, info if sid == info["sprintId"] else {**info, "sprintId": sid})
    if info["sprintId"] not in by_id:
        by_id[info["sprintId"]] = _format_sprint_doc({"sprintId": info["sprintId"]}, info)
    items = list(by_id.values())
    items.sort(key=lambda s: (s.get("startDate", ""), s.get("sprintId", "")), reverse=True)
    return items


def ping_mongo() -> dict[str, Any]:
    db = get_db()
    db.command("ping")
    meta = db.meta.find_one({"_id": "singleton"}) or {}
    return {
        "ok": True,
        "mongo": "ok",
        "db": DB_NAME,
        "storage": STORAGE_LABEL,
        "revision": int(meta.get("revision", 0)),
        "updatedAt": meta.get("updatedAt", "—"),
        "counts": {
            "agents": db.agents.count_documents({}),
            "tasks": db.tasks.count_documents({}),
            "logs": db.activity_logs.count_documents({}),
        },
    }


def _next_log_seq(db) -> int:
    doc = db.activity_logs.find_one(sort=[("seq", DESCENDING)], projection={"seq": 1})
    return int(doc["seq"]) + 1 if doc and "seq" in doc else 1


def _next_task_id(db) -> str:
    max_num = 0
    for doc in db.tasks.find({}, {"id": 1}):
        tid = str(doc.get("id", ""))
        m = re.match(r"^T-(\d+)$", tid)
        if m:
            max_num = max(max_num, int(m.group(1)))
    return f"T-{max_num + 1:03d}"


def _bump_meta(db, event: Optional[dict[str, Any]] = None) -> int:
    ts = now_display()
    update_set: dict[str, Any] = {"updatedAt": ts}
    if event is not None:
        update_set["lastEvent"] = event
    res = db.meta.find_one_and_update(
        {"_id": "singleton"},
        {
            "$inc": {"revision": 1},
            "$set": update_set,
            "$setOnInsert": {
                "title": "Frank 入口網站 — Agent 工作儀表板",
                "subtitle": "1 工頭 ＋ 4 入口各站 ＋ 5 FinLab 側邊欄大類專屬開發團隊",
                "portalUrl": "https://43-133-44-216.sslip.io",
                "repoPath": r"F:\github\finlab-stock-analyzer",
            },
        },
        upsert=True,
        return_document=True,
    )
    rev = int(res.get("revision", 1))
    if event is not None:
        db.meta.update_one({"_id": "singleton"}, {"$set": {"lastEvent.revision": rev}})
    return rev


def send_windows_toast(title: str, message: str) -> bool:
    """Fire a non-blocking native Windows 10/11 Toast notification via WinRT."""
    if os.name != "nt":
        return False
    safe_title = xml_utils.escape(title[:120])
    safe_msg = xml_utils.escape(message[:240])
    # Standard built-in Windows PowerShell AUMID so Toast shows cleanly without app registration
    app_id = r"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe"
    ps_script = (
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; "
        f"$xml = '<toast><visual><binding template=\"ToastText02\"><text id=\"1\">{safe_title}</text><text id=\"2\">{safe_msg}</text></binding></visual></toast>'; "
        "$doc = New-Object Windows.Data.Xml.Dom.XmlDocument; "
        "$doc.LoadXml($xml); "
        "$toast = New-Object Windows.UI.Notifications.ToastNotification $doc; "
        f"$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{app_id}'); "
        "$notifier.Show($toast)"
    )
    try:
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen(
            ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps_script],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
        return True
    except Exception:
        return False


def seed_from_json(force: bool = False) -> dict[str, Any]:
    """Import initial agents/tasks/activityLog from local dashboard-data.json into MongoDB."""
    ensure_indexes()
    ensure_default_members()
    db = get_db()
    if not force and db.agents.count_documents({}) > 0:
        return {"seeded": False, "reason": "already_populated", "counts": ping_mongo()["counts"]}

    if not JSON_CACHE_PATH.exists():
        raise FileNotFoundError(f"Seed file not found: {JSON_CACHE_PATH}")

    raw = json.loads(JSON_CACHE_PATH.read_text(encoding="utf-8"))
    meta_src = raw.get("meta") or {}
    agents_src = raw.get("agents") or []
    tasks_src = raw.get("tasks") or []
    logs_src = raw.get("activityLog") or []

    if force:
        db.agents.delete_many({})
        db.tasks.delete_many({})
        db.activity_logs.delete_many({})

    for idx, agent in enumerate(agents_src):
        doc = dict(agent)
        doc["_id"] = doc["id"]
        doc["order"] = idx
        doc.setdefault("updatedAt", meta_src.get("updatedAt", now_display()))
        db.agents.replace_one({"_id": doc["_id"]}, doc, upsert=True)

    for idx, task in enumerate(tasks_src):
        doc = dict(task)
        doc["_id"] = doc["id"]
        doc["order"] = idx
        doc.setdefault("createdAt", doc.get("updatedAt", now_display()))
        db.tasks.replace_one({"_id": doc["_id"]}, doc, upsert=True)

    # Logs in JSON are newest-first; assign seq so newest gets highest seq
    total_logs = len(logs_src)
    for idx, log_item in enumerate(logs_src):
        seq = total_logs - idx
        doc = dict(log_item)
        doc["seq"] = seq
        doc.setdefault("createdAt", now_iso())
        db.activity_logs.insert_one(doc)

    db.meta.replace_one(
        {"_id": "singleton"},
        {
            "_id": "singleton",
            "title": meta_src.get("title", "Frank 入口網站 — Agent 工作儀表板"),
            "subtitle": meta_src.get("subtitle", ""),
            "portalUrl": meta_src.get("portalUrl", "https://43-133-44-216.sslip.io"),
            "repoPath": meta_src.get("repoPath", r"F:\github\finlab-stock-analyzer"),
            "updatedAt": meta_src.get("updatedAt", now_display()),
            "revision": 1,
            "lastEvent": {
                "revision": 1,
                "kind": "seed",
                "title": "初始化完成",
                "message": f"已匯入 {len(agents_src)} 位成員與 {len(tasks_src)} 項工作至本機 MongoDB",
                "at": now_display(),
            },
        },
        upsert=True,
    )
    return {
        "seeded": True,
        "agents": len(agents_src),
        "tasks": len(tasks_src),
        "logs": total_logs,
    }


def sync_default_agents() -> dict[str, Any]:
    """Ensure any newly added agents in dashboard-data.json exist in MongoDB without overwriting live ones."""
    if not JSON_CACHE_PATH.exists():
        return {"added": []}
    raw = json.loads(JSON_CACHE_PATH.read_text(encoding="utf-8"))
    agents_src = raw.get("agents") or []
    meta_src = raw.get("meta") or {}
    db = get_db()
    added: list[str] = []
    for idx, agent in enumerate(agents_src):
        aid = str(agent.get("id", "")).strip()
        if not aid:
            continue
        if db.agents.find_one({"_id": aid}, {"_id": 1}) is None:
            doc = dict(agent)
            doc["_id"] = aid
            doc["order"] = idx
            doc.setdefault("updatedAt", now_display())
            db.agents.insert_one(doc)
            added.append(aid)
    if added:
        subtitle = meta_src.get("subtitle")
        if subtitle:
            db.meta.update_one({"_id": "singleton"}, {"$set": {"subtitle": subtitle}})
        _bump_meta(
            db,
            event={
                "kind": "agent_added",
                "agentId": added[-1],
                "title": "🎓 新成員報到",
                "message": f"團隊新增成員：{', '.join(added)}",
                "at": now_display(),
            },
        )
    return {"added": added}


def upsert_agent(agent: dict[str, Any]) -> dict[str, Any]:
    """Create or update an agent record in MongoDB."""
    aid = str(agent.get("id", "")).strip()
    if not aid:
        raise ValueError("Agent id is required")
    db = get_db()
    existing = db.agents.find_one({"_id": aid})
    order = existing.get("order") if existing else db.agents.count_documents({})
    doc = dict(existing or {})
    doc.update(agent)
    doc["_id"] = aid
    doc["id"] = aid
    doc["order"] = order
    doc["updatedAt"] = now_display()
    db.agents.replace_one({"_id": aid}, doc, upsert=True)
    rev = _bump_meta(
        db,
        event={
            "kind": "agent_upserted",
            "agentId": aid,
            "title": f"成員資料更新：{doc.get('name', aid)}",
            "message": doc.get("roleTitle", ""),
            "at": now_display(),
        },
    )
    export_local_cache()
    doc.pop("_id", None)
    return {"agent": doc, "revision": rev}


def ensure_default_members(db=None) -> list[str]:
    """Ensure built-in team members (e.g. Frank) exist without overwriting tokens."""
    db = db if db is not None else get_db()
    ts = now_display()
    added: list[str] = []
    for idx, item in enumerate(DEFAULT_MEMBERS):
        mid = item["id"]
        if db.members.find_one({"_id": mid}, {"_id": 1}) is None:
            doc = dict(item)
            doc["_id"] = mid
            doc["order"] = idx
            doc["createdAt"] = ts
            doc["updatedAt"] = ts
            db.members.insert_one(doc)
            added.append(mid)
    return added


def list_devices(db=None, *, member_id: Optional[str] = None) -> list[dict[str, Any]]:
    db = db if db is not None else get_db()
    query: dict[str, Any] = {}
    if member_id and member_id.strip():
        query["memberId"] = member_id.strip()
    now_dt = datetime.now(TAIPEI_TZ)
    docs = list(db.devices.find(query, {"_id": 0}))
    out: list[dict[str, Any]] = []
    for d in docs:
        item = dict(d)
        item["online"] = _is_device_online(item.get("lastSeenIso"), now_dt)
        out.append(item)
    out.sort(key=lambda x: (0 if x["online"] else 1, x.get("memberId", ""), x.get("id", "")))
    return out


def list_members(db=None) -> list[dict[str, Any]]:
    db = db if db is not None else get_db()
    ensure_default_members(db)
    devices = list_devices(db)
    dev_by_member: dict[str, list[dict[str, Any]]] = {}
    for d in devices:
        dev_by_member.setdefault(d.get("memberId", ""), []).append(d)
    docs = list(db.members.find({}, {"_id": 0, "order": 0}).sort("order", ASCENDING))
    out: list[dict[str, Any]] = []
    for m in docs:
        mid = m["id"]
        m_devs = dev_by_member.get(mid, [])
        token_hash = str(m.get("tokenHash") or "")
        out.append({
            "id": mid,
            "name": m.get("name", mid),
            "role": m.get("role", ""),
            "color": m.get("color", "#0EA5E9"),
            "active": bool(m.get("active", True)),
            "hasToken": bool(token_hash),
            "tokenHint": m.get("tokenHint", ""),
            "deviceCount": len(m_devs),
            "onlineDeviceCount": sum(1 for d in m_devs if d.get("online")),
            "createdAt": m.get("createdAt", ""),
            "updatedAt": m.get("updatedAt", ""),
        })
    return out


def upsert_member(
    member_id: str,
    *,
    name: str,
    role: str = "",
    color: str = "#0EA5E9",
    active: bool = True,
    generate_token: bool = False,
    sync_cache: bool = True,
) -> dict[str, Any]:
    mid = member_id.strip().lower()
    if not _MEMBER_ID_RE.match(mid):
        raise ValueError("成員 ID 限 1–32 字元，僅可用小寫英文、數字與 . _ -")
    clean_name = name.strip()[:40]
    if not clean_name:
        raise ValueError("成員名稱不可為空")
    ensure_indexes()
    db = get_db()
    ensure_default_members(db)
    existing = db.members.find_one({"_id": mid})
    ts = now_display()
    doc = dict(existing or {})
    doc["_id"] = mid
    doc["id"] = mid
    doc["name"] = clean_name
    doc["role"] = role.strip()[:60]
    doc["color"] = (color.strip() or "#0EA5E9")[:24]
    doc["active"] = bool(active)
    doc.setdefault("order", db.members.count_documents({}))
    doc.setdefault("createdAt", ts)
    doc["updatedAt"] = ts

    issued_token: Optional[str] = None
    if generate_token:
        issued_token = f"agm_{secrets.token_hex(16)}"
        doc["tokenHash"] = _hash_token(issued_token)
        doc["tokenHint"] = f"{issued_token[:8]}...{issued_token[-4:]}"

    db.members.replace_one({"_id": mid}, doc, upsert=True)
    db.activity_logs.insert_one({
        "seq": _next_log_seq(db),
        "time": now_hhmm(),
        "createdAt": now_iso(),
        "agentId": "foreman",
        "taskId": None,
        "action": "成員管理",
        "fromStatus": None,
        "toStatus": None,
        "message": f"{'新增' if not existing else '更新'} Scrum 成員：{clean_name}（{mid}）"
        + ("｜已核發個人金鑰" if issued_token else ""),
    })
    rev = _bump_meta(db, {
        "kind": "member_updated",
        "memberId": mid,
        "title": f"👤 成員更新：{clean_name}",
        "message": doc["role"] or mid,
        "at": ts,
    })
    if sync_cache:
        export_local_cache()
    member_view = next((m for m in list_members(db) if m["id"] == mid), None)
    res: dict[str, Any] = {"member": member_view, "revision": rev}
    if issued_token:
        res["issuedToken"] = issued_token
    return res


def rotate_member_token(member_id: str, *, sync_cache: bool = True) -> dict[str, Any]:
    mid = member_id.strip().lower()
    ensure_indexes()
    db = get_db()
    ensure_default_members(db)
    existing = db.members.find_one({"_id": mid})
    if not existing:
        raise KeyError(f"Member not found: {mid}")
    issued = f"agm_{secrets.token_hex(16)}"
    ts = now_display()
    db.members.update_one(
        {"_id": mid},
        {"$set": {
            "tokenHash": _hash_token(issued),
            "tokenHint": f"{issued[:8]}...{issued[-4:]}",
            "updatedAt": ts,
        }},
    )
    db.activity_logs.insert_one({
        "seq": _next_log_seq(db),
        "time": now_hhmm(),
        "createdAt": now_iso(),
        "agentId": "foreman",
        "taskId": None,
        "action": "核發金鑰",
        "fromStatus": None,
        "toStatus": None,
        "message": f"重設成員個人金鑰：{existing.get('name', mid)}（{mid}）",
    })
    rev = _bump_meta(db, {
        "kind": "member_token_rotated",
        "memberId": mid,
        "title": f"🔑 重設金鑰：{existing.get('name', mid)}",
        "message": mid,
        "at": ts,
    })
    if sync_cache:
        export_local_cache()
    member_view = next((m for m in list_members(db) if m["id"] == mid), None)
    return {"member": member_view, "issuedToken": issued, "revision": rev}


def revoke_member_token(member_id: str, *, sync_cache: bool = True) -> dict[str, Any]:
    mid = member_id.strip().lower()
    ensure_indexes()
    db = get_db()
    existing = db.members.find_one({"_id": mid})
    if not existing:
        raise KeyError(f"Member not found: {mid}")
    ts = now_display()
    db.members.update_one(
        {"_id": mid},
        {"$unset": {"tokenHash": "", "tokenHint": ""}, "$set": {"updatedAt": ts}},
    )
    db.activity_logs.insert_one({
        "seq": _next_log_seq(db),
        "time": now_hhmm(),
        "createdAt": now_iso(),
        "agentId": "foreman",
        "taskId": None,
        "action": "撤銷金鑰",
        "fromStatus": None,
        "toStatus": None,
        "message": f"撤銷成員金鑰：{existing.get('name', mid)}（{mid}）",
    })
    rev = _bump_meta(db, {
        "kind": "member_token_revoked",
        "memberId": mid,
        "title": f"🔒 已撤銷金鑰：{existing.get('name', mid)}",
        "message": mid,
        "at": ts,
    })
    if sync_cache:
        export_local_cache()
    member_view = next((m for m in list_members(db) if m["id"] == mid), None)
    return {"member": member_view, "revision": rev}


def delete_member(member_id: str, *, sync_cache: bool = True) -> dict[str, Any]:
    mid = member_id.strip().lower()
    if mid == "frank":
        raise ValueError("預設 PO 成員 frank 不可刪除")
    ensure_indexes()
    db = get_db()
    existing = db.members.find_one({"_id": mid})
    if not existing:
        raise KeyError(f"Member not found: {mid}")
    db.members.delete_one({"_id": mid})
    db.devices.delete_many({"memberId": mid})
    db.tasks.update_many(
        {"assigneeId": mid, "status": {"$ne": "done"}},
        {"$set": {"assigneeId": "frank", "updatedAt": now_display()}},
    )
    rev = _bump_meta(db, {
        "kind": "member_deleted",
        "memberId": mid,
        "title": f"移除成員：{existing.get('name', mid)}",
        "message": mid,
        "at": now_display(),
    })
    if sync_cache:
        export_local_cache()
    return {"deleted": mid, "revision": rev}


def verify_member_token(plain: str) -> Optional[dict[str, Any]]:
    tok = (plain or "").strip()
    if not tok:
        return None
    db = get_db()
    for doc in db.members.find({"active": {"$ne": False}, "tokenHash": {"$exists": True, "$ne": ""}}):
        if _verify_token_hash(tok, str(doc.get("tokenHash") or "")):
            return {
                "id": doc["id"],
                "name": doc.get("name", doc["id"]),
                "role": doc.get("role", ""),
                "color": doc.get("color", "#0EA5E9"),
            }
    return None


def register_device(
    device_id: str,
    *,
    member_id: str = "frank",
    label: str = "",
    client_type: str = "antigravity",
    os_name: str = "",
    hostname: str = "",
    workspace: str = "",
    sync_cache: bool = True,
) -> dict[str, Any]:
    did = device_id.strip()
    if not _DEVICE_ID_RE.match(did):
        raise ValueError("裝置代號限 1–64 字元，僅可用英數字與 . _ -")
    mid = (member_id or "frank").strip().lower()
    ensure_indexes()
    db = get_db()
    ensure_default_members(db)
    member = db.members.find_one({"_id": mid})
    if not member:
        raise KeyError(f"Member not found: {mid}")
    ctype = (client_type or "antigravity").strip().lower()
    if ctype not in VALID_CLIENT_TYPES:
        raise ValueError(f"不支援的 AI Client 類型：{ctype}")

    existing = db.devices.find_one({"_id": did})
    ts = now_display()
    iso_ts = now_iso()
    clean_label = (label or did).strip()[:48]
    doc = {
        "_id": did,
        "id": did,
        "memberId": mid,
        "label": clean_label,
        "clientType": ctype,
        "osName": os_name.strip()[:40],
        "hostname": hostname.strip()[:64],
        "workspace": workspace.strip()[:200],
        "lastSeenAt": ts,
        "lastSeenIso": iso_ts,
        "createdAt": existing.get("createdAt", ts) if existing else ts,
    }
    db.devices.replace_one({"_id": did}, doc, upsert=True)
    is_new_or_changed = (
        existing is None
        or existing.get("memberId") != mid
        or existing.get("clientType") != ctype
    )
    if is_new_or_changed:
        db.activity_logs.insert_one({
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": iso_ts,
            "agentId": "foreman",
            "taskId": None,
            "action": "裝置報到",
            "fromStatus": None,
            "toStatus": None,
            "message": f"💻 {member.get('name', mid)} 裝置「{clean_label}」（{did} · {ctype}）上線",
        })
    rev = _bump_meta(
        db,
        {
            "kind": "device_registered",
            "memberId": mid,
            "deviceId": did,
            "title": f"💻 裝置上線：{clean_label}",
            "message": f"{member.get('name', mid)} · {ctype}",
            "at": ts,
        }
        if is_new_or_changed
        else None,
    )
    if sync_cache:
        export_local_cache()
    dev_view = {k: v for k, v in doc.items() if k != "_id"}
    dev_view["online"] = True
    return {"device": dev_view, "revision": rev}


def delete_device(device_id: str, *, sync_cache: bool = True) -> dict[str, Any]:
    did = device_id.strip()
    ensure_indexes()
    db = get_db()
    existing = db.devices.find_one({"_id": did})
    if not existing:
        raise KeyError(f"Device not found: {did}")
    db.devices.delete_one({"_id": did})
    rev = _bump_meta(db, {
        "kind": "device_deleted",
        "deviceId": did,
        "title": f"移除裝置：{existing.get('label', did)}",
        "message": did,
        "at": now_display(),
    })
    if sync_cache:
        export_local_cache()
    return {"deleted": did, "revision": rev}


def get_meta_brief() -> dict[str, Any]:
    db = get_db()
    meta = db.meta.find_one({"_id": "singleton"}, {"_id": 0})
    if not meta:
        return {"revision": 0, "updatedAt": "—", "lastEvent": None}
    return meta


def get_state(auto_seed: bool = True, sprint_id: Optional[str] = None) -> dict[str, Any]:
    db = get_db()
    if auto_seed and db.agents.count_documents({}) == 0 and JSON_CACHE_PATH.exists():
        seed_from_json(force=False)
    ensure_default_members(db)

    meta = db.meta.find_one({"_id": "singleton"}, {"_id": 0}) or {
        "title": "Frank 入口網站 — Agent 工作儀表板",
        "subtitle": "",
        "updatedAt": now_display(),
        "revision": 0,
    }
    agents = list(db.agents.find({}, {"_id": 0, "order": 0}).sort("order", ASCENDING))
    tasks = list(
        db.tasks.find({}, {"_id": 0, "order": 0, "report": 0}).sort(
            [("updatedAt", DESCENDING), ("order", ASCENDING)]
        )
    )
    for t in tasks:
        if not t.get("hasReport"):
            t["hasReport"] = (REPORTS_DIR / f"{t.get('id', '')}.md").exists()
        if not t.get("assigneeId"):
            t["assigneeId"] = "frank"
    logs = list(
        db.activity_logs.find({}, {"_id": 0, "seq": 0})
        .sort("seq", DESCENDING)
        .limit(80)
    )
    jarvis_checks = list(
        db.jarvis_checks.find({}, {"_id": 0, "seq": 0})
        .sort("seq", DESCENDING)
        .limit(12)
    )
    return {
        "meta": meta,
        "sprint": get_sprint_state(db, sprint_id),
        "sprints": list_sprints(db),
        "members": list_members(db),
        "devices": list_devices(db),
        "agents": agents,
        "tasks": tasks,
        "activityLog": logs,
        "jarvisChecks": jarvis_checks,
    }


def export_local_cache() -> dict[str, Any]:
    """Write MongoDB state back to dashboard-data.json and dashboard-data.js as offline fallback."""
    if NO_FILE_CACHE:
        meta = get_meta_brief()
        return {"skipped": True, "revision": int(meta.get("revision", 0))}
    state = get_state(auto_seed=False)
    json_text = json.dumps(state, ensure_ascii=False, indent=2) + "\n"
    JSON_CACHE_PATH.write_text(json_text, encoding="utf-8")
    js_text = (
        "// Auto-generated from local MongoDB (agent_dashboard) — do not edit directly.\n"
        f"window.AGENT_DASHBOARD_DATA = {json_text.strip()};\n"
    )
    JS_CACHE_PATH.write_text(js_text, encoding="utf-8")
    return {"json": str(JSON_CACHE_PATH), "js": str(JS_CACHE_PATH), "revision": state["meta"].get("revision", 0)}


def export_full_snapshot() -> dict[str, Any]:
    """Export complete MongoDB collections (including all embedded reports) for cloud migration."""
    db = get_db()
    return {
        "meta": db.meta.find_one({"_id": "singleton"}, {"_id": 0}) or {},
        "sprint_meta": list(db.sprint_meta.find({}, {"_id": 0})),
        "members": list(db.members.find({}, {"_id": 0}).sort("order", ASCENDING)),
        "devices": list(db.devices.find({}, {"_id": 0})),
        "agents": list(db.agents.find({}, {"_id": 0}).sort("order", ASCENDING)),
        "tasks": list(db.tasks.find({}, {"_id": 0}).sort("order", ASCENDING)),
        "activity_logs": list(db.activity_logs.find({}, {"_id": 0}).sort("seq", ASCENDING)),
    }


def import_full_snapshot(snapshot: dict[str, Any]) -> dict[str, Any]:
    """Atomically replace cloud MongoDB collections from a full PC snapshot."""
    ensure_indexes()
    db = get_db()
    agents = snapshot.get("agents") or []
    tasks = snapshot.get("tasks") or []
    logs = snapshot.get("activity_logs") or []
    sprints = snapshot.get("sprint_meta") or []
    members = snapshot.get("members") or []
    devices = snapshot.get("devices") or []
    meta = dict(snapshot.get("meta") or {})
    meta["_id"] = "singleton"
    meta["updatedAt"] = now_display()
    meta["revision"] = int(meta.get("revision", 1)) + 1

    if sprints:
        db.sprint_meta.delete_many({})
        for sdoc in sprints:
            sitem = dict(sdoc)
            sid = sitem.get("sprintId")
            if sid:
                sitem["_id"] = sid
                db.sprint_meta.replace_one({"_id": sid}, sitem, upsert=True)

    if members:
        db.members.delete_many({})
        for idx, mdoc in enumerate(members):
            mitem = dict(mdoc)
            mid = mitem.get("id")
            if mid:
                mitem["_id"] = mid
                mitem.setdefault("order", idx)
                db.members.replace_one({"_id": mid}, mitem, upsert=True)
    ensure_default_members(db)

    if "devices" in snapshot:
        db.devices.delete_many({})
        for ddoc in devices:
            ditem = dict(ddoc)
            did = ditem.get("id")
            if did:
                ditem["_id"] = did
                db.devices.replace_one({"_id": did}, ditem, upsert=True)

    db.agents.delete_many({})
    for idx, doc in enumerate(agents):
        item = dict(doc)
        item["_id"] = item["id"]
        item.setdefault("order", idx)
        db.agents.replace_one({"_id": item["_id"]}, item, upsert=True)

    db.tasks.delete_many({})
    for idx, doc in enumerate(tasks):
        item = dict(doc)
        item["_id"] = item["id"]
        item.setdefault("order", idx)
        db.tasks.replace_one({"_id": item["_id"]}, item, upsert=True)

    db.activity_logs.delete_many({})
    for idx, doc in enumerate(logs):
        item = dict(doc)
        item.setdefault("seq", idx + 1)
        db.activity_logs.insert_one(item)

    db.meta.replace_one({"_id": "singleton"}, meta, upsert=True)
    return {
        "imported": True,
        "agents": len(agents),
        "tasks": len(tasks),
        "logs": len(logs),
        "revision": meta["revision"],
    }


def _agent_name(db, agent_id: str) -> str:
    doc = db.agents.find_one({"_id": agent_id}, {"name": 1})
    return str(doc["name"]) if doc and "name" in doc else agent_id


def add_task(
    *,
    title: str,
    agent_id: str = "foreman",
    assignee_id: str = "frank",
    handoff_note: Optional[str] = None,
    description: str = "",
    status: str = "todo",
    priority: str = "P1",
    site: str = "全局",
    branch: str = "待開 worktree",
    tags: Optional[list[str]] = None,
    task_id: Optional[str] = None,
    dispatch: str = "manual",
    sprint_id: Optional[str] = None,
    size: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    if status not in VALID_TASK_STATUSES:
        raise ValueError(f"Invalid task status: {status}")
    if priority not in VALID_PRIORITIES:
        raise ValueError(f"Invalid priority: {priority}")
    if dispatch not in VALID_DISPATCH_STATES:
        raise ValueError(f"Invalid dispatch state: {dispatch}")
    if size is not None and size.strip() and size.strip() not in VALID_TASK_SIZES:
        raise ValueError(f"Invalid task size: {size}")

    ensure_indexes()
    db = get_db()
    if db.agents.count_documents({}) == 0 and JSON_CACHE_PATH.exists():
        seed_from_json(force=False)
    ensure_default_members(db)

    clean_assignee = (assignee_id or "frank").strip().lower() or "frank"
    if clean_assignee != "unassigned" and db.members.find_one({"_id": clean_assignee}, {"_id": 1}) is None:
        raise ValueError(f"未知的負責成員：{clean_assignee}")

    tid = task_id.strip() if task_id else _next_task_id(db)
    if db.tasks.find_one({"_id": tid}):
        raise ValueError(f"Task {tid} already exists")

    ts = now_display()
    min_order_doc = db.tasks.find_one(sort=[("order", ASCENDING)], projection={"order": 1})
    new_order = (int(min_order_doc["order"]) - 1) if min_order_doc and "order" in min_order_doc else 0

    task_doc = {
        "_id": tid,
        "id": tid,
        "title": title.strip(),
        "description": description.strip(),
        "agentId": agent_id,
        "assigneeId": clean_assignee,
        "status": status,
        "priority": priority,
        "site": site.strip() or "全局",
        "branch": branch.strip() or "—",
        "tags": [t.strip() for t in (tags or []) if t.strip()],
        "dispatch": dispatch if status == "todo" else "manual",
        "createdAt": ts,
        "updatedAt": ts,
        "order": new_order,
    }
    if handoff_note is not None and handoff_note.strip():
        task_doc["handoffNote"] = handoff_note.strip()[:500]
    if sprint_id is not None and sprint_id.strip():
        task_doc["sprintId"] = sprint_id.strip()
    elif status in ("in_progress", "review", "blocked"):
        task_doc["sprintId"] = current_sprint_info()["sprintId"]
    if size is not None and size.strip():
        task_doc["size"] = size.strip()
    db.tasks.insert_one(task_doc)

    agent_label = _agent_name(db, agent_id)
    status_zh = STATUS_LABELS.get(status, status)
    dispatch_suffix = "｜🚀 已加入工頭自動派工佇列" if task_doc["dispatch"] == "queued" else ""
    log_msg = f"新增工作 {tid}「{task_doc['title']}」（指派：{agent_label}，狀態：{status_zh}{dispatch_suffix}）"
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": agent_id,
            "taskId": tid,
            "action": "待派工" if task_doc["dispatch"] == "queued" else "新增工作",
            "fromStatus": None,
            "toStatus": status,
            "message": log_msg,
        }
    )

    event = {
        "kind": "task_queued" if task_doc["dispatch"] == "queued" else "task_added",
        "taskId": tid,
        "agentId": agent_id,
        "toStatus": status,
        "dispatch": task_doc["dispatch"],
        "title": f"{'🚀 待派工' if task_doc['dispatch'] == 'queued' else '新增工作'} {tid}（{priority}）",
        "message": f"{agent_label}：{task_doc['title']}",
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(f"📋 {event['title']}", event["message"])

    clean_task = {k: v for k, v in task_doc.items() if k not in ("_id", "order")}
    return {"task": clean_task, "revision": rev, "event": event}


def update_task(
    task_id: str,
    *,
    status: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None,
    agent_id: Optional[str] = None,
    assignee_id: Optional[str] = None,
    handoff_note: Optional[str] = None,
    completed_by_member: Optional[str] = None,
    completed_by_device: Optional[str] = None,
    priority: Optional[str] = None,
    site: Optional[str] = None,
    branch: Optional[str] = None,
    tags: Optional[list[str]] = None,
    dispatch: Optional[str] = None,
    sprint_id: Optional[str] = None,
    size: Optional[str] = None,
    note: Optional[str] = None,
    agent_status: Optional[str] = None,
    agent_text: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    ensure_default_members(db)
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    updates: dict[str, Any] = {}
    if status is not None:
        if status not in VALID_TASK_STATUSES:
            raise ValueError(f"Invalid task status: {status}")
        updates["status"] = status
        if status == "done":
            if dispatch is None:
                updates["dispatch"] = "manual"
            updates["leaseExpiresAt"] = None
            if completed_by_member:
                updates["completedByMember"] = completed_by_member.strip()
            if completed_by_device:
                updates["completedByDevice"] = completed_by_device.strip()
        elif status == "review":
            if dispatch is None:
                updates["dispatch"] = "manual"
            updates["leaseExpiresAt"] = None
            updates["reviewStatus"] = "pending"
            if not existing.get("sprintId") and not sprint_id:
                updates["sprintId"] = current_sprint_info()["sprintId"]
        elif status == "todo":
            updates["claimedByMember"] = None
            updates["claimedByDevice"] = None
            updates["claimedClient"] = None
            updates["claimedAt"] = None
            updates["leaseExpiresAt"] = None
    if title is not None:
        updates["title"] = title.strip()
    if description is not None:
        updates["description"] = description.strip()
    if agent_id is not None:
        updates["agentId"] = agent_id
    if assignee_id is not None:
        clean_assignee = assignee_id.strip().lower() or "frank"
        if clean_assignee != "unassigned" and db.members.find_one({"_id": clean_assignee}, {"_id": 1}) is None:
            raise ValueError(f"未知的負責成員：{clean_assignee}")
        updates["assigneeId"] = clean_assignee
    if handoff_note is not None:
        updates["handoffNote"] = handoff_note.strip()[:500]
    if priority is not None:
        if priority not in VALID_PRIORITIES:
            raise ValueError(f"Invalid priority: {priority}")
        updates["priority"] = priority
    if site is not None:
        updates["site"] = site.strip()
    if branch is not None:
        updates["branch"] = branch.strip()
    if tags is not None:
        updates["tags"] = [t.strip() for t in tags if t.strip()]
    if dispatch is not None:
        if dispatch not in VALID_DISPATCH_STATES:
            raise ValueError(f"Invalid dispatch state: {dispatch}")
        updates["dispatch"] = dispatch
    if sprint_id is not None:
        updates["sprintId"] = sprint_id.strip()
    if size is not None:
        s_val = size.strip()
        if s_val and s_val not in VALID_TASK_SIZES:
            raise ValueError(f"Invalid task size: {size}")
        updates["size"] = s_val

    ts = now_display()
    updates["updatedAt"] = ts
    db.tasks.update_one({"_id": task_id}, {"$set": updates})
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0})

    old_status = existing.get("status")
    new_status = updated.get("status")
    old_dispatch = existing.get("dispatch", "manual")
    new_dispatch = updated.get("dispatch", "manual")
    eff_agent_id = updated.get("agentId", "foreman")
    agent_label = _agent_name(db, eff_agent_id)

    # Optionally update assigned agent status in the same atomic workflow
    if agent_status is not None or agent_text is not None:
        a_upd: dict[str, Any] = {"updatedAt": ts}
        if agent_status is not None:
            if agent_status not in VALID_AGENT_STATUSES:
                raise ValueError(f"Invalid agent status: {agent_status}")
            a_upd["status"] = agent_status
        if agent_text is not None:
            a_upd["statusText"] = agent_text.strip()
        db.agents.update_one({"_id": eff_agent_id}, {"$set": a_upd})

    status_changed = old_status != new_status
    dispatch_changed = old_dispatch != new_dispatch
    if status_changed:
        from_zh = STATUS_LABELS.get(old_status, str(old_status))
        to_zh = STATUS_LABELS.get(new_status, str(new_status))
        action = {
            "in_progress": "開工",
            "review": "送交審核",
            "blocked": "待核准",
            "done": "完工",
            "todo": "退回待辦",
        }.get(new_status, "狀態變更")
        msg = f"{task_id}「{updated['title']}」：{from_zh} → {to_zh}"
        if note:
            msg += f"（{note.strip()}）"
        event_title = f"[{action}] {task_id} → {to_zh}"
        event_msg = f"{agent_label}：{updated['title']}" + (f"｜{note.strip()}" if note else "")
    elif dispatch_changed:
        if new_dispatch == "queued":
            action = "待派工"
            msg = f"{task_id}「{updated['title']}」已標記為「🚀 等待工頭自動派工」"
            event_title = f"🚀 已排入派工佇列 {task_id}"
            event_msg = f"{agent_label}：{updated['title']}"
        elif new_dispatch == "dispatched":
            action = "工頭接單"
            msg = f"工頭已接單並派發 {task_id}「{updated['title']}」給 {agent_label}"
            event_title = f"🤖 工頭已派工 {task_id}"
            event_msg = f"{agent_label}：{updated['title']}"
        else:
            action = "取消派工"
            msg = f"{task_id}「{updated['title']}」已取消自動派工排隊"
            event_title = f"⏸ 取消派工 {task_id}"
            event_msg = updated["title"]
    else:
        action = "更新"
        msg = note.strip() if note else f"已更新工作 {task_id}「{updated['title']}」內容"
        event_title = f"[更新] {task_id}"
        event_msg = msg

    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": eff_agent_id,
            "taskId": task_id,
            "action": action,
            "fromStatus": old_status,
            "toStatus": new_status,
            "message": msg,
        }
    )

    event = {
        "kind": "task_status" if status_changed else "task_updated",
        "taskId": task_id,
        "agentId": eff_agent_id,
        "fromStatus": old_status,
        "toStatus": new_status,
        "title": event_title,
        "message": event_msg,
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        icon = {"done": "✅", "review": "🔍", "blocked": "❗", "in_progress": "⚡", "todo": "📌"}.get(new_status, "🔔")
        send_windows_toast(f"{icon} {event_title}", event_msg)

    return {"task": updated, "revision": rev, "event": event}


def delete_task(task_id: str, *, notify: bool = False, sync_cache: bool = True) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")
    db.tasks.delete_one({"_id": task_id})
    ts = now_display()
    msg = f"移除工作 {task_id}「{existing.get('title', '')}」"
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": existing.get("agentId", "foreman"),
            "taskId": task_id,
            "action": "移除",
            "fromStatus": existing.get("status"),
            "toStatus": None,
            "message": msg,
        }
    )
    event = {
        "kind": "task_deleted",
        "taskId": task_id,
        "agentId": existing.get("agentId", "foreman"),
        "title": f"移除工作 {task_id}",
        "message": existing.get("title", ""),
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev
    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(f"🗑️ {event['title']}", event["message"])
    return {"deleted": task_id, "revision": rev, "event": event}


def update_agent(
    agent_id: str,
    *,
    status: Optional[str] = None,
    status_text: Optional[str] = None,
    worktree: Optional[str] = None,
    note: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    existing = db.agents.find_one({"_id": agent_id})
    if not existing:
        raise KeyError(f"Agent not found: {agent_id}")

    updates: dict[str, Any] = {}
    if status is not None:
        if status not in VALID_AGENT_STATUSES:
            raise ValueError(f"Invalid agent status: {status}")
        updates["status"] = status
    if status_text is not None:
        updates["statusText"] = status_text.strip()
    if worktree is not None:
        updates["worktree"] = worktree.strip()

    ts = now_display()
    updates["updatedAt"] = ts
    db.agents.update_one({"_id": agent_id}, {"$set": updates})
    updated = db.agents.find_one({"_id": agent_id}, {"_id": 0, "order": 0})

    old_status = existing.get("status")
    new_status = updated.get("status")
    agent_label = updated.get("name", agent_id)
    to_zh = STATUS_LABELS.get(new_status, str(new_status))

    msg = note.strip() if note else f"{agent_label} 狀態更新為「{to_zh}」：{updated.get('statusText', '')}"
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": agent_id,
            "taskId": None,
            "action": "成員狀態",
            "fromStatus": old_status,
            "toStatus": new_status,
            "message": msg,
        }
    )

    event = {
        "kind": "agent_status",
        "agentId": agent_id,
        "fromStatus": old_status,
        "toStatus": new_status,
        "title": f"👤 {agent_label} → {to_zh}",
        "message": updated.get("statusText", "") or msg,
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    return {"agent": updated, "revision": rev, "event": event}


def add_log(
    *,
    agent_id: str,
    action: str,
    message: str,
    task_id: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    ts = now_display()
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": agent_id,
            "taskId": task_id,
            "action": action.strip(),
            "fromStatus": None,
            "toStatus": None,
            "message": message.strip(),
        }
    )
    agent_label = _agent_name(db, agent_id)
    event = {
        "kind": "log",
        "agentId": agent_id,
        "taskId": task_id,
        "title": f"[{action.strip()}] {agent_label}",
        "message": message.strip(),
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(f"📋 {event['title']}", event["message"])

    return {"revision": rev, "event": event}


def add_jarvis_check(
    *,
    summary: str,
    sites_ok: str = "5/5 正常",
    disk_info: str = "",
    ssl_days: Optional[float] = None,
    blind_spots: Optional[list[dict[str, Any]]] = None,
    actions: Optional[list[str]] = None,
    notify: bool = False,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """Record one JARVIS autonomous patrol + blind-spot check on the dashboard wall."""
    ensure_indexes()
    db = get_db()
    ts = now_display()
    latest = db.jarvis_checks.find_one({}, {"seq": 1}, sort=[("seq", DESCENDING)])
    seq = int(latest["seq"]) + 1 if latest and "seq" in latest else 1
    clean_spots: list[dict[str, str]] = []
    for item in (blind_spots or [])[:8]:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()[:120]
        detail = str(item.get("detail") or "").strip()[:300]
        sev = str(item.get("severity") or "medium").strip().lower()
        if sev not in ("high", "medium", "low"):
            sev = "medium"
        if title:
            clean_spots.append({"title": title, "severity": sev, "detail": detail})
    clean_actions = [str(a).strip()[:180] for a in (actions or [])[:6] if str(a).strip()]
    doc = {
        "id": f"J-{seq:03d}",
        "at": ts,
        "createdAt": now_iso(),
        "summary": summary.strip()[:300],
        "sitesOk": sites_ok.strip()[:60] or "5/5 正常",
        "diskInfo": disk_info.strip()[:120],
        "sslDays": round(float(ssl_days), 1) if ssl_days is not None else None,
        "blindSpots": clean_spots,
        "actions": clean_actions,
    }
    db.jarvis_checks.insert_one({"seq": seq, **doc})
    event = {
        "kind": "jarvis_check",
        "agentId": "foreman",
        "title": "🤖 JARVIS 自主巡檢完成",
        "message": doc["summary"],
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev
    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], doc["summary"])
    return {"check": doc, "revision": rev, "event": event}


def list_queued_tasks(
    *,
    assignee_id: Optional[str] = None,
    include_unassigned: bool = True,
    include_handoff: bool = True,
    device_id: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Return actionable tasks: legacy dispatch=queued OR member/device-scoped pending/handoff tasks."""
    ensure_indexes()
    db = get_db()

    if not assignee_id or not assignee_id.strip():
        docs = list(
            db.tasks.find(
                {
                    "dispatch": "queued",
                    "$or": [
                        {"status": "todo"},
                        {"approval": "approved"},
                    ],
                },
                {"_id": 0, "order": 0, "report": 0},
            )
        )
        for d in docs:
            d.setdefault("assigneeId", "frank")
            d["queueReason"] = "approved_continue" if d.get("approval") == "approved" else "new_dispatch"
        docs.sort(
            key=lambda t: (
                0 if t.get("approval") == "approved" else 1,
                PRIORITY_RANK.get(t.get("priority", "P2"), 9),
                t.get("createdAt", ""),
            )
        )
        return docs

    clean_assignee = assignee_id.strip().lower()
    clean_device = (device_id or "").strip()
    now_dt = datetime.now(TAIPEI_TZ)

    assignee_clauses: list[dict[str, Any]] = [
        {"assigneeId": clean_assignee},
        {"claimedByMember": clean_assignee},
    ]
    if include_unassigned:
        assignee_clauses.append({"assigneeId": {"$in": [None, "", "unassigned"]}})
        if clean_assignee == "frank":
            assignee_clauses.append({"assigneeId": {"$exists": False}})

    raw_docs = list(
        db.tasks.find(
            {"status": {"$ne": "done"}, "$or": assignee_clauses},
            {"_id": 0, "order": 0, "report": 0},
        )
    )

    reason_rank = {
        "approved_continue": 0,
        "same_device_resume": 1,
        "assigned_todo": 2,
        "lease_expired": 3,
        "same_member_handoff": 4,
        "unassigned_pool": 5,
    }
    docs: list[dict[str, Any]] = []
    for d in raw_docs:
        d.setdefault("assigneeId", "frank")
        st = d.get("status", "todo")
        eff_assignee = (d.get("assigneeId") or "frank").strip().lower()
        is_unassigned = eff_assignee in ("", "unassigned")
        belongs_to_member = (eff_assignee == clean_assignee) or (is_unassigned and include_unassigned)

        reason: Optional[str] = None
        if st == "blocked":
            if d.get("approval") == "approved" and d.get("dispatch") == "queued" and belongs_to_member:
                reason = "approved_continue"
        elif st == "todo":
            if belongs_to_member:
                reason = "unassigned_pool" if is_unassigned else "assigned_todo"
        elif st == "in_progress":
            lease_expired = _is_lease_expired(d.get("leaseExpiresAt"), now_dt)
            owner_member = (d.get("claimedByMember") or "").strip().lower()
            owner_device = (d.get("claimedByDevice") or "").strip()
            if lease_expired and belongs_to_member:
                reason = "lease_expired"
            elif owner_member == clean_assignee and include_handoff:
                if clean_device and owner_device == clean_device:
                    reason = "same_device_resume"
                else:
                    reason = "same_member_handoff"
            elif not owner_member and belongs_to_member:
                reason = "assigned_todo" if not is_unassigned else "unassigned_pool"

        if reason:
            d["queueReason"] = reason
            docs.append(d)

    docs.sort(
        key=lambda t: (
            reason_rank.get(t.get("queueReason", ""), 9),
            PRIORITY_RANK.get(t.get("priority", "P2"), 9),
            t.get("createdAt", ""),
        )
    )
    return docs


def approve_task(
    task_id: str,
    *,
    note: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """User approves a blocked/pending task directly on Dashboard -> queues for foreman execution."""
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    ts = now_display()
    old_status = existing.get("status")
    eff_agent_id = existing.get("agentId", "foreman")
    agent_label = _agent_name(db, eff_agent_id)

    update_fields: dict[str, Any] = {
        "approval": "approved",
        "approvedAt": ts,
        "approvalNote": (note or "").strip(),
        "dispatch": "queued",
        "status": "in_progress",
        "updatedAt": ts,
    }
    db.tasks.update_one({"_id": task_id}, {"$set": update_fields})
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0, "report": 0})

    msg = f"使用者已於儀表板核准 {task_id}「{updated['title']}」，已排入工頭自動執行佇列"
    if note and note.strip():
        msg += f"（核准備註：{note.strip()}）"
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": eff_agent_id,
            "taskId": task_id,
            "action": "已核准",
            "fromStatus": old_status,
            "toStatus": "in_progress",
            "message": msg,
        }
    )

    event = {
        "kind": "task_approved",
        "taskId": task_id,
        "agentId": eff_agent_id,
        "fromStatus": old_status,
        "toStatus": "in_progress",
        "approval": "approved",
        "dispatch": "queued",
        "title": f"✅ 已核准 {task_id}（等待工頭執行）",
        "message": f"{agent_label}：{updated['title']}" + (f"｜{note.strip()}" if note and note.strip() else ""),
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    return {"approved": True, "task": updated, "revision": rev, "event": event}


def reject_task(
    task_id: str,
    *,
    note: str = "",
    requeue: bool = False,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """User requests changes / rejects a blocked task on Dashboard."""
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    ts = now_display()
    old_status = existing.get("status")
    eff_agent_id = existing.get("agentId", "foreman")
    reason = (note or "").strip()
    new_desc = existing.get("description", "")
    if reason:
        new_desc = (new_desc + f"\n[退回修改 {ts}] {reason}").strip()

    update_fields: dict[str, Any] = {
        "approval": "rejected",
        "approvalNote": reason,
        "status": "todo",
        "dispatch": "queued" if requeue else "manual",
        "description": new_desc,
        "updatedAt": ts,
    }
    db.tasks.update_one({"_id": task_id}, {"$set": update_fields})
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0, "report": 0})

    msg = f"使用者於儀表板退回 {task_id}「{updated['title']}」"
    if reason:
        msg += f"（原因：{reason}）"
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": eff_agent_id,
            "taskId": task_id,
            "action": "退回修改",
            "fromStatus": old_status,
            "toStatus": "todo",
            "message": msg,
        }
    )

    event = {
        "kind": "task_rejected",
        "taskId": task_id,
        "agentId": eff_agent_id,
        "fromStatus": old_status,
        "toStatus": "todo",
        "approval": "rejected",
        "title": f"↩ 退回修改 {task_id}",
        "message": reason or updated["title"],
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    return {"rejected": True, "task": updated, "revision": rev, "event": event}


def review_task(
    task_id: str,
    *,
    decision: str,
    note: str = "",
    reviewer_id: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """PO / Frank reviews a task: approve -> done, reject -> in_progress with review note."""
    clean_decision = (decision or "").strip().lower()
    if clean_decision not in ("approve", "reject"):
        raise ValueError(f"Invalid review decision: {decision}")

    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    ts = now_display()
    old_status = existing.get("status")
    eff_agent_id = existing.get("agentId", "foreman")
    agent_label = _agent_name(db, eff_agent_id)
    reason = (note or "").strip()[:500]
    reviewer = (reviewer_id or "frank").strip() or "frank"

    if clean_decision == "approve":
        target_status = "done"
        update_fields: dict[str, Any] = {
            "status": target_status,
            "dispatch": "manual",
            "leaseExpiresAt": None,
            "reviewStatus": "approved",
            "reviewedAt": ts,
            "reviewedBy": reviewer,
            "reviewNote": reason,
            "completedByMember": reviewer,
            "updatedAt": ts,
        }
        action_label = "審核通過"
        event_kind = "task_review_approved"
        log_msg = f"Frank 已審核通過 {task_id}「{existing.get('title', '')}」，狀態改為已完成"
        if reason:
            log_msg += f"（審核備註：{reason}）"
        event_title = f"✅ 審核通過 {task_id}"
        event_msg = f"{agent_label}：{existing.get('title', '')}" + (f"｜{reason}" if reason else "")
    else:
        target_status = "in_progress"
        update_fields = {
            "status": target_status,
            "dispatch": "manual",
            "reviewStatus": "rejected",
            "reviewedAt": ts,
            "reviewedBy": reviewer,
            "reviewNote": reason,
            "updatedAt": ts,
        }
        if not existing.get("sprintId"):
            update_fields["sprintId"] = current_sprint_info()["sprintId"]
        action_label = "退回修改"
        event_kind = "task_review_rejected"
        log_msg = f"Frank 退回修改 {task_id}「{existing.get('title', '')}」，狀態改回進行中"
        if reason:
            log_msg += f"（退回意見：{reason}）"
        event_title = f"↩ 退回修改 {task_id}"
        event_msg = reason or f"{agent_label}：{existing.get('title', '')}"

    db.tasks.update_one({"_id": task_id}, {"$set": update_fields})
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0, "report": 0})

    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": eff_agent_id,
            "taskId": task_id,
            "action": action_label,
            "fromStatus": old_status,
            "toStatus": target_status,
            "message": log_msg,
        }
    )

    event = {
        "kind": event_kind,
        "taskId": task_id,
        "agentId": eff_agent_id,
        "fromStatus": old_status,
        "toStatus": target_status,
        "reviewStatus": update_fields["reviewStatus"],
        "reviewNote": reason,
        "reviewedAt": ts,
        "title": event_title,
        "message": event_msg,
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    return {
        "ok": True,
        "decision": clean_decision,
        "task": updated,
        "revision": rev,
        "event": event,
    }


def claim_task(
    task_id: str,
    *,
    note: Optional[str] = None,
    notify: bool = True,
    sync_cache: bool = True,
    member_id: Optional[str] = None,
    device_id: Optional[str] = None,
    client_type: str = "antigravity",
    lease_minutes: int = DEFAULT_LEASE_MINUTES,
    takeover: bool = False,
) -> dict[str, Any]:
    """Atomically claim a queued task or multi-device lease (supports same-member cross-device takeover)."""
    ensure_indexes()
    db = get_db()
    ensure_default_members(db)
    ts = now_display()

    # Legacy single-agent dispatch queue mode (preserves existing dashboard_cli behavior)
    if not member_id and not device_id:
        existing = db.tasks.find_one({"_id": task_id, "dispatch": "queued"})
        if not existing:
            return {"claimed": False, "taskId": task_id, "reason": "not_queued_or_already_claimed"}

        was_approved = existing.get("approval") == "approved"
        set_fields: dict[str, Any] = {
            "dispatch": "dispatched",
            "status": "in_progress",
            "updatedAt": ts,
        }
        if was_approved:
            set_fields["approval"] = "executing"

        claimed = db.tasks.find_one_and_update(
            {"_id": task_id, "dispatch": "queued"},
            {"$set": set_fields},
            return_document=True,
        )
        if not claimed:
            return {"claimed": False, "taskId": task_id, "reason": "not_queued_or_already_claimed"}

        eff_agent_id = claimed.get("agentId", "foreman")
        agent_label = _agent_name(db, eff_agent_id)
        short_title = claimed.get("title", "")[:24]
        db.agents.update_one(
            {"_id": eff_agent_id},
            {"$set": {"status": "working", "statusText": f"{'核准執行' if was_approved else '執行'} {task_id}：{short_title}", "updatedAt": ts}},
        )

        action_label = "核准執行" if was_approved else "自動派工"
        msg = (
            f"工頭已接收核准指令，開始執行 {task_id}「{claimed.get('title', '')}」"
            if was_approved
            else f"工頭自動巡檢已接單並派發 {task_id}「{claimed.get('title', '')}」給 {agent_label}"
        )
        if note:
            msg += f"（{note.strip()}）"
        db.activity_logs.insert_one(
            {
                "seq": _next_log_seq(db),
                "time": now_hhmm(),
                "createdAt": now_iso(),
                "agentId": eff_agent_id,
                "taskId": task_id,
                "action": action_label,
                "fromStatus": existing.get("status", "todo"),
                "toStatus": "in_progress",
                "message": msg,
            }
        )

        event = {
            "kind": "task_claimed",
            "taskId": task_id,
            "agentId": eff_agent_id,
            "fromStatus": existing.get("status", "todo"),
            "toStatus": "in_progress",
            "dispatch": "dispatched",
            "approval": claimed.get("approval"),
            "title": f"{'🚀 執行已核准工作' if was_approved else '🤖 工頭自動派工'} {task_id}",
            "message": f"{agent_label}：{claimed.get('title', '')}",
            "at": ts,
        }
        rev = _bump_meta(db, event)
        event["revision"] = rev

        if sync_cache:
            export_local_cache()
        if notify:
            send_windows_toast(event["title"], event["message"])

        clean = {k: v for k, v in claimed.items() if k not in ("_id", "order", "report")}
        return {"claimed": True, "wasApproved": was_approved, "task": clean, "revision": rev, "event": event}

    # Multi-member / Multi-device atomic lease claiming
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    eff_member = (member_id or "frank").strip().lower()
    if db.members.find_one({"_id": eff_member}, {"_id": 1}) is None:
        raise KeyError(f"Member not found: {eff_member}")
    eff_device = (device_id or f"{eff_member}-cli").strip()
    if not _DEVICE_ID_RE.match(eff_device):
        raise ValueError("裝置代號格式無效")
    eff_client = (client_type or "antigravity").strip().lower()
    if eff_client not in VALID_CLIENT_TYPES:
        eff_client = "cli"
    safe_lease = max(5, min(int(lease_minutes or DEFAULT_LEASE_MINUTES), 240))

    cur_status = existing.get("status", "todo")
    if cur_status == "done":
        return {"claimed": False, "taskId": task_id, "reason": "already_done"}
    if cur_status == "blocked" and not (existing.get("approval") == "approved" and existing.get("dispatch") == "queued"):
        return {"claimed": False, "taskId": task_id, "reason": "blocked_pending_approval"}

    now_iso_val = now_iso()
    old_member = (existing.get("claimedByMember") or "").strip().lower()
    old_device = (existing.get("claimedByDevice") or "").strip()
    old_lease = existing.get("leaseExpiresAt")
    lease_active = bool(old_member and old_lease and not _is_lease_expired(old_lease))

    if cur_status == "in_progress" and lease_active:
        if old_member != eff_member:
            return {
                "claimed": False,
                "taskId": task_id,
                "reason": "locked_by_other",
                "claimedByMember": old_member,
                "claimedByDevice": old_device,
                "leaseExpiresAt": old_lease,
            }
        if old_device and old_device != eff_device and not takeover:
            return {
                "claimed": False,
                "taskId": task_id,
                "reason": "locked_by_same_member_other_device",
                "claimedByMember": old_member,
                "claimedByDevice": old_device,
                "leaseExpiresAt": old_lease,
            }

    allowed_conditions: list[dict[str, Any]] = [
        {"status": "todo"},
        {"status": "blocked", "approval": "approved", "dispatch": "queued"},
        {"status": "in_progress", "leaseExpiresAt": {"$lte": now_iso_val}},
        {"status": "in_progress", "claimedByMember": {"$in": [None, ""]}},
        {"status": "in_progress", "claimedByMember": eff_member, "claimedByDevice": eff_device},
    ]
    if takeover:
        allowed_conditions.append({"status": "in_progress", "claimedByMember": eff_member})

    was_approved = existing.get("approval") == "approved"
    was_takeover = bool(
        cur_status == "in_progress"
        and old_member == eff_member
        and old_device
        and old_device != eff_device
    )

    lease_until = now_iso_plus(safe_lease)
    set_fields = {
        "status": "in_progress",
        "dispatch": "dispatched",
        "claimedByMember": eff_member,
        "claimedByDevice": eff_device,
        "claimedClient": eff_client,
        "claimedAt": ts,
        "leaseExpiresAt": lease_until,
        "updatedAt": ts,
    }
    if was_approved:
        set_fields["approval"] = "executing"
    if existing.get("assigneeId") in (None, "", "unassigned"):
        set_fields["assigneeId"] = eff_member

    claimed = db.tasks.find_one_and_update(
        {"_id": task_id, "$or": allowed_conditions},
        {"$set": set_fields},
        return_document=True,
    )
    if not claimed:
        latest = db.tasks.find_one({"_id": task_id}, {"_id": 0}) or {}
        return {
            "claimed": False,
            "taskId": task_id,
            "reason": "locked_by_other",
            "claimedByMember": latest.get("claimedByMember"),
            "claimedByDevice": latest.get("claimedByDevice"),
            "leaseExpiresAt": latest.get("leaseExpiresAt"),
        }

    # Touch / auto-register device heartbeat alongside claim
    register_device(
        eff_device,
        member_id=eff_member,
        label=eff_device,
        client_type=eff_client,
        sync_cache=False,
    )

    eff_agent_id = claimed.get("agentId", "foreman")
    member_doc = db.members.find_one({"_id": eff_member}, {"name": 1})
    member_label = str(member_doc.get("name", eff_member)) if member_doc else eff_member
    if was_takeover:
        action_label = "跨機接手"
        msg = f"🔄 {member_label} 跨機接手 {task_id}（{old_device} → {eff_device}）"
        event_title = f"🔄 跨機接手 {task_id}"
    elif was_approved:
        action_label = "核准領單"
        msg = f"✅ {member_label}（{eff_device}）接手已核准工作 {task_id}「{claimed.get('title', '')}」"
        event_title = f"✅ 領單 {task_id}"
    else:
        action_label = "裝置領單"
        msg = f"💻 {member_label}（{eff_device} · {eff_client}）領取 {task_id}「{claimed.get('title', '')}」"
        event_title = f"💻 領單 {task_id}"
    if note and note.strip():
        msg += f"（{note.strip()}）"

    db.activity_logs.insert_one({
        "seq": _next_log_seq(db),
        "time": now_hhmm(),
        "createdAt": now_iso(),
        "agentId": eff_agent_id,
        "taskId": task_id,
        "action": action_label,
        "fromStatus": cur_status,
        "toStatus": "in_progress",
        "message": msg,
    })

    event = {
        "kind": "task_claimed",
        "taskId": task_id,
        "agentId": eff_agent_id,
        "memberId": eff_member,
        "deviceId": eff_device,
        "fromStatus": cur_status,
        "toStatus": "in_progress",
        "dispatch": "dispatched",
        "title": event_title,
        "message": f"{member_label} @ {eff_device}：{claimed.get('title', '')}",
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    clean = {k: v for k, v in claimed.items() if k not in ("_id", "order", "report")}
    return {
        "claimed": True,
        "wasApproved": was_approved,
        "wasTakeover": was_takeover,
        "task": clean,
        "revision": rev,
        "event": event,
    }


def heartbeat_task(
    task_id: str,
    *,
    member_id: Optional[str] = None,
    device_id: Optional[str] = None,
    lease_minutes: int = DEFAULT_LEASE_MINUTES,
    note: Optional[str] = None,
    is_admin: bool = False,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """Renew an active task lease and update the claiming device heartbeat."""
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")
    if existing.get("status") != "in_progress":
        raise ValueError(f"工作 {task_id} 非進行中狀態，無法續約")

    cur_owner = (existing.get("claimedByMember") or "").strip().lower()
    req_member = (member_id or cur_owner or "frank").strip().lower()
    if not is_admin and cur_owner and cur_owner != req_member:
        raise PermissionError(f"工作 {task_id} 目前由 {cur_owner} 鎖定中")

    safe_lease = max(5, min(int(lease_minutes or DEFAULT_LEASE_MINUTES), 240))
    ts = now_display()
    lease_until = now_iso_plus(safe_lease)
    updates: dict[str, Any] = {
        "leaseExpiresAt": lease_until,
        "updatedAt": ts,
    }
    if device_id and device_id.strip():
        updates["claimedByDevice"] = device_id.strip()
        register_device(device_id.strip(), member_id=req_member, label=device_id.strip(), sync_cache=False)

    db.tasks.update_one({"_id": task_id}, {"$set": updates})
    if note and note.strip():
        db.activity_logs.insert_one({
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": now_iso(),
            "agentId": existing.get("agentId", "foreman"),
            "taskId": task_id,
            "action": "進度續約",
            "fromStatus": "in_progress",
            "toStatus": "in_progress",
            "message": f"{req_member}（{updates.get('claimedByDevice') or existing.get('claimedByDevice') or 'cli'}）：{note.strip()}",
        })
    rev = _bump_meta(db)
    if sync_cache:
        export_local_cache()
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0, "report": 0})
    return {"ok": True, "task": updated, "leaseExpiresAt": lease_until, "revision": rev}


def release_task(
    task_id: str,
    *,
    member_id: Optional[str] = None,
    device_id: Optional[str] = None,
    handoff_note: str = "",
    branch: Optional[str] = None,
    target_status: str = "todo",
    is_admin: bool = False,
    notify: bool = False,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """Release a locked task cleanly so another PC/NB or teammate can resume it."""
    if target_status not in ("todo", "blocked"):
        raise ValueError("釋放狀態僅支援 todo 或 blocked")
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")

    cur_owner = (existing.get("claimedByMember") or "").strip().lower()
    req_member = (member_id or "").strip().lower()
    if not is_admin and cur_owner and req_member and cur_owner != req_member:
        raise PermissionError(f"工作 {task_id} 目前由 {cur_owner} 鎖定中，無法由 {req_member} 釋放")

    ts = now_display()
    old_device = existing.get("claimedByDevice") or device_id or "未標記裝置"
    clean_note = (handoff_note or "").strip()[:500]
    updates: dict[str, Any] = {
        "status": target_status,
        "dispatch": "queued" if target_status == "todo" else "manual",
        "claimedByMember": None,
        "claimedByDevice": None,
        "claimedClient": None,
        "claimedAt": None,
        "leaseExpiresAt": None,
        "updatedAt": ts,
    }
    if clean_note:
        updates["handoffNote"] = clean_note
    if branch is not None and branch.strip():
        updates["branch"] = branch.strip()

    db.tasks.update_one({"_id": task_id}, {"$set": updates})
    updated = db.tasks.find_one({"_id": task_id}, {"_id": 0, "order": 0, "report": 0})

    eff_agent_id = existing.get("agentId", "foreman")
    msg = f"🔄 已從 {old_device} 釋放 {task_id} 待他機接手"
    if clean_note:
        msg += f"（交接備註：{clean_note}）"
    db.activity_logs.insert_one({
        "seq": _next_log_seq(db),
        "time": now_hhmm(),
        "createdAt": now_iso(),
        "agentId": eff_agent_id,
        "taskId": task_id,
        "action": "交接釋放",
        "fromStatus": existing.get("status"),
        "toStatus": target_status,
        "message": msg,
    })

    event = {
        "kind": "task_released",
        "taskId": task_id,
        "agentId": eff_agent_id,
        "fromStatus": existing.get("status"),
        "toStatus": target_status,
        "title": f"🔄 交接釋放 {task_id}",
        "message": clean_note or updated.get("title", ""),
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev
    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])
    return {"released": True, "task": updated, "revision": rev, "event": event}


def save_task_report(task_id: str, markdown: str, *, sync_cache: bool = True) -> dict[str, Any]:
    """Persist full task inspection/delivery report into both MongoDB (tasks.report) and reports/<id>.md."""
    ensure_indexes()
    db = get_db()
    existing = db.tasks.find_one({"_id": task_id})
    if not existing:
        raise KeyError(f"Task not found: {task_id}")
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    report_path = REPORTS_DIR / f"{task_id}.md"
    report_path.write_text(markdown, encoding="utf-8")
    ts = now_display()
    db.tasks.update_one(
        {"_id": task_id},
        {"$set": {"report": markdown, "hasReport": True, "reportUpdatedAt": ts}},
    )
    rev = _bump_meta(db)
    if sync_cache:
        export_local_cache()
    return {"taskId": task_id, "filePath": str(report_path), "revision": rev}


def get_task_report(task_id: str) -> dict[str, Any]:
    db = get_db()
    doc = db.tasks.find_one({"_id": task_id}, {"_id": 0, "id": 1, "title": 1, "report": 1, "reportUpdatedAt": 1})
    report_path = REPORTS_DIR / f"{task_id}.md"
    md = (doc or {}).get("report")
    if not md and report_path.exists():
        md = report_path.read_text(encoding="utf-8")
    if not md:
        raise KeyError(f"Report not found for {task_id}")
    return {
        "taskId": task_id,
        "title": (doc or {}).get("title", task_id),
        "markdown": md,
        "filePath": str(report_path) if report_path.exists() else "",
        "updatedAt": (doc or {}).get("reportUpdatedAt", ""),
    }


def _ensure_sprint_doc(db, sprint_id: Optional[str] = None) -> tuple[str, dict[str, Any]]:
    info = current_sprint_info()
    sid = (sprint_id or info["sprintId"]).strip()
    doc = db.sprint_meta.find_one({"_id": sid})
    if not doc:
        doc = {
            "_id": sid,
            "sprintId": sid,
            "startDate": info["startDate"],
            "endDate": info["endDate"],
            "rangeLabel": info["rangeLabel"],
            "lengthDays": SPRINT_LENGTH_DAYS,
            "goal": "",
            "goals": [],
            "retro": {"good": [], "improve": [], "tryNext": []},
            "increments": [],
            "updatedAt": now_display(),
        }
        db.sprint_meta.insert_one(doc)
    return sid, doc


def _next_goal_id(existing_goals: list[dict[str, Any]]) -> str:
    max_num = 0
    for g in existing_goals:
        m = re.match(r"^G-(\d+)$", str(g.get("id", "")))
        if m:
            max_num = max(max_num, int(m.group(1)))
    return f"G-{max_num + 1:02d}"


def _next_increment_id(existing_incs: list[dict[str, Any]]) -> str:
    max_num = 0
    for inc in existing_incs:
        m = re.match(r"^INC-(\d+)$", str(inc.get("id", "")))
        if m:
            max_num = max(max_num, int(m.group(1)))
    return f"INC-{max_num + 1:02d}"


def update_sprint_meta(
    *,
    goal: Optional[str] = None,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    sid, _ = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    updates: dict[str, Any] = {"updatedAt": ts}
    if goal is not None:
        updates["goal"] = goal.strip()
    db.sprint_meta.update_one({"_id": sid}, {"$set": updates})
    event = {
        "kind": "sprint_updated",
        "title": f"🎯 更新 {sid} 目標",
        "message": updates.get("goal", "") or "已更新 Sprint 目標",
        "at": ts,
    }
    rev = _bump_meta(db, event)
    if sync_cache:
        export_local_cache()
    return {"sprint": get_sprint_state(db, sid), "revision": rev, "event": event}


def add_sprint_goal(
    title: str,
    *,
    po_request: str = "",
    status: str = "in_progress",
    date_label: Optional[str] = None,
    goal_id: Optional[str] = None,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    clean_title = title.strip()
    if not clean_title:
        raise ValueError("Goal title is required")
    clean_status = (status or "in_progress").strip()
    if clean_status not in VALID_GOAL_STATUSES:
        raise ValueError(f"Invalid goal status: {status}")

    ensure_indexes()
    db = get_db()
    sid, doc = _ensure_sprint_doc(db, sprint_id)
    existing_goals = list(doc.get("goals") or [])
    gid = (goal_id or "").strip() or _next_goal_id(existing_goals)
    if any(str(g.get("id", "")) == gid for g in existing_goals):
        raise ValueError(f"Goal {gid} already exists in {sid}")

    ts = now_display()
    now_local = datetime.now(TAIPEI_TZ)
    goal_item = {
        "id": gid[:24],
        "title": clean_title[:160],
        "poRequest": (po_request or "").strip()[:300],
        "status": clean_status,
        "dateLabel": (date_label or now_local.strftime("%m/%d")).strip()[:40],
        "at": ts,
    }
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$push": {"goals": goal_item}, "$set": {"updatedAt": ts}},
    )
    event = {
        "kind": "sprint_goal_added",
        "title": f"🎯 新增 PO 目標 {gid}",
        "message": goal_item["title"],
        "at": ts,
    }
    rev = _bump_meta(db, event)
    if sync_cache:
        export_local_cache()
    return {"goal": goal_item, "sprint": get_sprint_state(db, sid), "revision": rev}


def update_sprint_goal(
    goal_id: str,
    *,
    title: Optional[str] = None,
    po_request: Optional[str] = None,
    status: Optional[str] = None,
    date_label: Optional[str] = None,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    sid, doc = _ensure_sprint_doc(db, sprint_id)
    goals = list(doc.get("goals") or [])
    target_idx = next((i for i, g in enumerate(goals) if str(g.get("id", "")) == goal_id), None)
    if target_idx is None:
        raise KeyError(f"Goal not found: {goal_id}")

    item = dict(goals[target_idx])
    if title is not None:
        clean_t = title.strip()
        if not clean_t:
            raise ValueError("Goal title cannot be empty")
        item["title"] = clean_t[:160]
    if po_request is not None:
        item["poRequest"] = po_request.strip()[:300]
    if status is not None:
        clean_s = status.strip()
        if clean_s not in VALID_GOAL_STATUSES:
            raise ValueError(f"Invalid goal status: {status}")
        item["status"] = clean_s
    if date_label is not None:
        item["dateLabel"] = date_label.strip()[:40]

    ts = now_display()
    item["at"] = ts
    goals[target_idx] = item
    db.sprint_meta.update_one({"_id": sid}, {"$set": {"goals": goals, "updatedAt": ts}})
    event = {
        "kind": "sprint_goal_updated",
        "title": f"🎯 更新目標 {goal_id}",
        "message": item["title"],
        "at": ts,
    }
    rev = _bump_meta(db, event)
    if sync_cache:
        export_local_cache()
    return {"goal": item, "sprint": get_sprint_state(db, sid), "revision": rev}


def delete_sprint_goal(
    goal_id: str,
    *,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    sid, _ = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$pull": {"goals": {"id": goal_id}}, "$set": {"updatedAt": ts}},
    )
    rev = _bump_meta(db)
    if sync_cache:
        export_local_cache()
    return {"deleted": goal_id, "sprint": get_sprint_state(db, sid), "revision": rev}


def add_retro_item(
    category: str,
    text: str,
    *,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    if category not in VALID_RETRO_CATEGORIES:
        raise ValueError(f"Invalid retro category: {category}")
    clean = text.strip()
    if not clean:
        raise ValueError("Retro item text is required")
    ensure_indexes()
    db = get_db()
    sid, _ = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    item = {"id": uuid.uuid4().hex[:10], "text": clean, "at": ts}
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$push": {f"retro.{category}": item}, "$set": {"updatedAt": ts}},
    )
    rev = _bump_meta(db, {"kind": "sprint_retro", "title": f"🔄 新增 {sid} 回顧", "message": clean, "at": ts})
    if sync_cache:
        export_local_cache()
    return {"item": item, "sprint": get_sprint_state(db, sid), "revision": rev}


def delete_retro_item(
    category: str,
    item_id: str,
    *,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    if category not in VALID_RETRO_CATEGORIES:
        raise ValueError(f"Invalid retro category: {category}")
    ensure_indexes()
    db = get_db()
    sid, _ = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$pull": {f"retro.{category}": {"id": item_id}}, "$set": {"updatedAt": ts}},
    )
    rev = _bump_meta(db)
    if sync_cache:
        export_local_cache()
    return {"deleted": item_id, "sprint": get_sprint_state(db, sid), "revision": rev}


def add_increment(
    title: str,
    summary: str = "",
    task_ids: Optional[list[str]] = None,
    *,
    goal_id: Optional[str] = None,
    deliverables: Optional[list[str]] = None,
    links: Optional[list[dict[str, str]]] = None,
    inc_id: Optional[str] = None,
    date_label: Optional[str] = None,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    clean_title = title.strip()
    if not clean_title:
        raise ValueError("Increment title is required")
    ensure_indexes()
    db = get_db()
    sid, doc = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    now_local = datetime.now(TAIPEI_TZ)
    existing_incs = list(doc.get("increments") or [])
    eid = (inc_id or "").strip() or _next_increment_id(existing_incs)
    inc = {
        "id": eid[:32],
        "goalId": (goal_id or "").strip()[:24],
        "title": clean_title[:160],
        "summary": summary.strip()[:600],
        "deliverables": [str(d).strip()[:200] for d in (deliverables or []) if str(d).strip()],
        "links": _sanitize_links(links),
        "taskIds": [str(t).strip()[:24] for t in (task_ids or []) if str(t).strip()],
        "dateLabel": (date_label or now_local.strftime("%m/%d")).strip()[:40],
        "at": ts,
    }
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$push": {"increments": {"$each": [inc], "$position": 0}}, "$set": {"updatedAt": ts}},
    )
    rev = _bump_meta(
        db,
        {"kind": "sprint_increment", "title": f"🏆 彙整成果：{clean_title}", "message": inc["summary"] or clean_title, "at": ts},
    )
    if sync_cache:
        export_local_cache()
    return {"increment": inc, "sprint": get_sprint_state(db, sid), "revision": rev}


def update_increment(
    inc_id: str,
    *,
    title: Optional[str] = None,
    summary: Optional[str] = None,
    goal_id: Optional[str] = None,
    deliverables: Optional[list[str]] = None,
    links: Optional[list[dict[str, str]]] = None,
    task_ids: Optional[list[str]] = None,
    date_label: Optional[str] = None,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    sid, doc = _ensure_sprint_doc(db, sprint_id)
    incs = list(doc.get("increments") or [])
    target_idx = next((i for i, item in enumerate(incs) if str(item.get("id", "")) == inc_id), None)
    if target_idx is None:
        raise KeyError(f"Increment not found: {inc_id}")

    item = dict(incs[target_idx])
    if title is not None:
        clean_t = title.strip()
        if not clean_t:
            raise ValueError("Increment title cannot be empty")
        item["title"] = clean_t[:160]
    if summary is not None:
        item["summary"] = summary.strip()[:600]
    if goal_id is not None:
        item["goalId"] = goal_id.strip()[:24]
    if deliverables is not None:
        item["deliverables"] = [str(d).strip()[:200] for d in deliverables if str(d).strip()]
    if links is not None:
        item["links"] = _sanitize_links(links)
    if task_ids is not None:
        item["taskIds"] = [str(t).strip()[:24] for t in task_ids if str(t).strip()]
    if date_label is not None:
        item["dateLabel"] = date_label.strip()[:40]

    ts = now_display()
    item["at"] = ts
    incs[target_idx] = item
    db.sprint_meta.update_one({"_id": sid}, {"$set": {"increments": incs, "updatedAt": ts}})
    rev = _bump_meta(db, {"kind": "sprint_increment_updated", "title": f"🏆 更新成果：{item['title']}", "message": item.get("summary", ""), "at": ts})
    if sync_cache:
        export_local_cache()
    return {"increment": item, "sprint": get_sprint_state(db, sid), "revision": rev}


def delete_increment(
    inc_id: str,
    *,
    sprint_id: Optional[str] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    sid, _ = _ensure_sprint_doc(db, sprint_id)
    ts = now_display()
    db.sprint_meta.update_one(
        {"_id": sid},
        {"$pull": {"increments": {"id": inc_id}}, "$set": {"updatedAt": ts}},
    )
    rev = _bump_meta(db)
    if sync_cache:
        export_local_cache()
    return {"deleted": inc_id, "sprint": get_sprint_state(db, sid), "revision": rev}


def sync_sprint_bundle(
    *,
    sprint_id: str,
    start_date: str,
    end_date: str,
    range_label: str,
    goal: str = "",
    goals: Optional[list[dict[str, Any]]] = None,
    increments: Optional[list[dict[str, Any]]] = None,
    retro: Optional[dict[str, Any]] = None,
    length_days: int = SPRINT_LENGTH_DAYS,
    assign_task_ids: Optional[list[str]] = None,
    delete_sprint_ids: Optional[list[str]] = None,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """Atomically upsert a complete 2-week Sprint document, goals, bound outcomes, retro, and task bindings."""
    clean_sid = sprint_id.strip()
    if not clean_sid:
        raise ValueError("sprintId is required")
    ensure_indexes()
    db = get_db()
    ts = now_display()

    norm_goals: list[dict[str, Any]] = []
    for idx, g in enumerate(goals or [], start=1):
        ng = _normalize_goal_item(g, idx)
        if ng:
            if not ng["at"]:
                ng["at"] = ts
            norm_goals.append(ng)

    norm_incs: list[dict[str, Any]] = []
    for idx, inc in enumerate(increments or [], start=1):
        ni = _normalize_increment_item(inc, idx)
        if ni:
            if not ni["at"]:
                ni["at"] = ts
            norm_incs.append(ni)

    raw_retro = retro if isinstance(retro, dict) else {}
    norm_retro: dict[str, list[dict[str, Any]]] = {"good": [], "improve": [], "tryNext": []}
    for cat in VALID_RETRO_CATEGORIES:
        for idx, item in enumerate(raw_retro.get(cat) or [], start=1):
            if isinstance(item, str) and item.strip():
                norm_retro[cat].append({"id": f"{cat}-{idx:02d}", "text": item.strip()[:300], "at": ts})
            elif isinstance(item, dict) and str(item.get("text", "")).strip():
                norm_retro[cat].append({
                    "id": str(item.get("id") or f"{cat}-{idx:02d}").strip()[:24],
                    "text": str(item.get("text")).strip()[:300],
                    "at": str(item.get("at") or ts)[:32],
                })

    doc = {
        "_id": clean_sid,
        "sprintId": clean_sid,
        "startDate": start_date.strip()[:10],
        "endDate": end_date.strip()[:10],
        "rangeLabel": range_label.strip()[:80],
        "lengthDays": int(length_days or SPRINT_LENGTH_DAYS),
        "goal": goal.strip()[:300],
        "goals": norm_goals,
        "increments": norm_incs,
        "retro": norm_retro,
        "updatedAt": ts,
    }
    db.sprint_meta.replace_one({"_id": clean_sid}, doc, upsert=True)

    assigned_count = 0
    clean_assign = [str(tid).strip() for tid in (assign_task_ids or []) if str(tid).strip()]
    if clean_assign:
        res_upd = db.tasks.update_many(
            {"_id": {"$in": clean_assign}},
            {"$set": {"sprintId": clean_sid}},
        )
        assigned_count = int(res_upd.modified_count + res_upd.matched_count - res_upd.modified_count)

    deleted_sprints: list[str] = []
    for old_sid in (delete_sprint_ids or []):
        clean_old = str(old_sid).strip()
        if clean_old and clean_old != clean_sid:
            dres = db.sprint_meta.delete_one({"_id": clean_old})
            if dres.deleted_count > 0:
                deleted_sprints.append(clean_old)

    event = {
        "kind": "sprint_synced",
        "title": f"🚀 同步雙週 Sprint {clean_sid}",
        "message": f"{len(norm_goals)} 項 PO 目標 ⇄ {len(norm_incs)} 項具體成果（{clean_sid}）",
        "at": ts,
    }
    rev = _bump_meta(db, event)
    if sync_cache:
        export_local_cache()
    return {
        "sprint": get_sprint_state(db, clean_sid),
        "sprints": list_sprints(db),
        "assignedTasks": len(clean_assign),
        "deletedSprints": deleted_sprints,
        "revision": rev,
        "event": event,
    }


def create_portfolio_inquiry(
    *,
    name: str,
    email: str,
    message: str,
    company: str = "",
    team_size: str = "",
    topic: str = "workshop-refactor",
    timeline: str = "",
    source_ip: str = "",
    user_agent: str = "",
    notify: bool = True,
    sync_cache: bool = True,
) -> dict[str, Any]:
    """Persist a public /portfolio/ B2B consulting inquiry without leaking PII into public logs."""
    clean_name = (name or "").strip()
    clean_email = (email or "").strip()
    clean_message = (message or "").strip()
    clean_company = (company or "").strip()
    clean_team = (team_size or "").strip()
    clean_topic = (topic or "").strip() or "other"
    clean_timeline = (timeline or "").strip()

    if not clean_name:
        raise ValueError("請填寫聯絡人姓名或稱呼")
    if not _EMAIL_RE.match(clean_email):
        raise ValueError("請輸入有效的電子信箱格式")
    if len(clean_message) < 5:
        raise ValueError("需求說明至少需填寫 5 個字元")
    if clean_topic not in VALID_INQUIRY_TOPICS:
        raise ValueError(f"不支援的合作主題：{clean_topic}")

    ensure_indexes()
    db = get_db()
    now_local = datetime.now(TAIPEI_TZ)
    inq_id = f"INQ-{now_local.strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
    ts = now_display()
    iso_ts = now_iso()
    topic_label = INQUIRY_TOPIC_LABELS.get(clean_topic, clean_topic)

    doc: dict[str, Any] = {
        "_id": inq_id,
        "id": inq_id,
        "name": clean_name[:80],
        "company": clean_company[:120],
        "email": clean_email[:160],
        "teamSize": clean_team[:40],
        "topic": clean_topic,
        "topicLabel": topic_label,
        "timeline": clean_timeline[:60],
        "message": clean_message[:2000],
        "status": "new",
        "note": "",
        "sourceIp": (source_ip or "").strip()[:64],
        "userAgent": (user_agent or "").strip()[:200],
        "createdAt": iso_ts,
        "displayAt": ts,
        "updatedAt": ts,
    }
    db.portfolio_inquiries.insert_one(doc)
    clean_doc = {k: v for k, v in doc.items() if k != "_id"}

    # 避免將客戶 Email / 姓名 / 機密需求直接寫入未授權可讀的公開狀態流（GET /api/state）
    team_suffix = f"（團隊 {clean_team}）" if clean_team else ""
    db.activity_logs.insert_one(
        {
            "seq": _next_log_seq(db),
            "time": now_hhmm(),
            "createdAt": iso_ts,
            "agentId": "portal-agent",
            "taskId": None,
            "action": "企業詢價",
            "fromStatus": None,
            "toStatus": None,
            "message": f"📩 收到新企業洽談 {inq_id}｜{topic_label}{team_suffix}",
        }
    )
    event = {
        "kind": "portfolio_inquiry",
        "inquiryId": inq_id,
        "agentId": "portal-agent",
        "title": f"📩 新企業洽談 {inq_id}",
        "message": f"{topic_label}{team_suffix}",
        "at": ts,
    }
    rev = _bump_meta(db, event)
    event["revision"] = rev

    if sync_cache:
        export_local_cache()
    if notify:
        send_windows_toast(event["title"], event["message"])

    return {"inquiry": clean_doc, "revision": rev, "event": event}


def list_portfolio_inquiries(*, status: Optional[str] = None, limit: int = 50) -> list[dict[str, Any]]:
    if status is not None and status.strip():
        if status.strip() not in VALID_INQUIRY_STATUSES:
            raise ValueError(f"Invalid inquiry status: {status}")
        query: dict[str, Any] = {"status": status.strip()}
    else:
        query = {}
    ensure_indexes()
    db = get_db()
    safe_limit = max(1, min(int(limit), 200))
    return list(
        db.portfolio_inquiries.find(query, {"_id": 0})
        .sort([("createdAt", DESCENDING)])
        .limit(safe_limit)
    )


def update_portfolio_inquiry(
    inquiry_id: str,
    *,
    status: Optional[str] = None,
    note: Optional[str] = None,
) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    existing = db.portfolio_inquiries.find_one({"_id": inquiry_id})
    if not existing:
        raise KeyError(f"Inquiry not found: {inquiry_id}")

    updates: dict[str, Any] = {"updatedAt": now_display()}
    if status is not None:
        clean_status = status.strip()
        if clean_status not in VALID_INQUIRY_STATUSES:
            raise ValueError(f"Invalid inquiry status: {status}")
        updates["status"] = clean_status
    if note is not None:
        updates["note"] = note.strip()[:1000]

    db.portfolio_inquiries.update_one({"_id": inquiry_id}, {"$set": updates})
    updated = db.portfolio_inquiries.find_one({"_id": inquiry_id}, {"_id": 0})
    return {"inquiry": updated}


def delete_portfolio_inquiry(inquiry_id: str) -> dict[str, Any]:
    ensure_indexes()
    db = get_db()
    res = db.portfolio_inquiries.delete_one({"_id": inquiry_id})
    if res.deleted_count == 0:
        raise KeyError(f"Inquiry not found: {inquiry_id}")
    return {"deleted": inquiry_id}


def dispatch_inquiry_webhook(inquiry: dict[str, Any]) -> None:
    """Best-effort optional webhook / Telegram alert when a new inquiry arrives."""
    summary_text = (
        f"📩 新企業合作洽談 {inquiry.get('id', '')}\n"
        f"主題：{inquiry.get('topicLabel', '')}\n"
        f"聯絡人：{inquiry.get('name', '')}（{inquiry.get('company') or '未填公司'}）\n"
        f"信箱：{inquiry.get('email', '')}\n"
        f"規模／時程：{inquiry.get('teamSize') or '未指定'} ／ {inquiry.get('timeline') or '未指定'}\n"
        f"內容：{inquiry.get('message', '')}"
    )

    webhook_url = os.environ.get("PORTFOLIO_INQUIRY_WEBHOOK_URL", "").strip()
    if webhook_url:
        try:
            body = json.dumps(
                {"content": summary_text, "text": summary_text, "inquiry": inquiry},
                ensure_ascii=False,
            ).encode("utf-8")
            req = urllib.request.Request(
                webhook_url,
                data=body,
                method="POST",
                headers={"Content-Type": "application/json", "User-Agent": "frank-portal-inquiry/1.0"},
            )
            with urllib.request.urlopen(req, timeout=8):
                pass
        except Exception:
            pass

    tg_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if tg_token and tg_chat_id:
        try:
            tg_body = json.dumps(
                {"chat_id": tg_chat_id, "text": summary_text},
                ensure_ascii=False,
            ).encode("utf-8")
            tg_req = urllib.request.Request(
                f"https://api.telegram.org/bot{tg_token}/sendMessage",
                data=tg_body,
                method="POST",
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(tg_req, timeout=8):
                pass
        except Exception:
            pass
