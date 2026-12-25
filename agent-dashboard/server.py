"""Local FastAPI + SSE server for Frank Portal Agent Work Dashboard (backed by local MongoDB)."""

from __future__ import annotations

import asyncio
import hmac
import json
import os
import re
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, PlainTextResponse, StreamingResponse
from pydantic import BaseModel, Field

import db_store
import wake_store

WRITE_TOKEN = os.environ.get("AGENT_DASHBOARD_WRITE_TOKEN", "").strip()
ALT_ADMIN_TOKEN = os.environ.get("AGENT_DASHBOARD_ALT_TOKEN", "").strip()
WAKE_API_TOKEN = os.environ.get("WAKE_API_TOKEN", "").strip()

_INQUIRY_WINDOW_SECONDS = 900
_INQUIRY_MAX_PER_WINDOW = 5
_inquiry_rate_hits: dict[str, list[float]] = {}


def _extract_client_ip(request: Request) -> str:
    fwd = request.headers.get("X-Forwarded-For", "").strip()
    if fwd:
        first = fwd.split(",", 1)[0].strip()
        if first:
            return first[:64]
    real_ip = request.headers.get("X-Real-IP", "").strip()
    if real_ip:
        return real_ip[:64]
    return (request.client.host if request.client else "unknown")[:64]


def _check_inquiry_rate_limit(ip: str) -> bool:
    now = time.monotonic()
    cutoff = now - _INQUIRY_WINDOW_SECONDS
    recent = [t for t in _inquiry_rate_hits.get(ip, []) if t > cutoff]
    if len(recent) >= _INQUIRY_MAX_PER_WINDOW:
        _inquiry_rate_hits[ip] = recent
        return False
    recent.append(now)
    _inquiry_rate_hits[ip] = recent
    return True


def _is_admin_token(provided: str) -> bool:
    if not WRITE_TOKEN and not ALT_ADMIN_TOKEN:
        return True
    val = provided.strip()
    if not val:
        return False
    if WRITE_TOKEN and hmac.compare_digest(val, WRITE_TOKEN):
        return True
    if ALT_ADMIN_TOKEN and hmac.compare_digest(val, ALT_ADMIN_TOKEN):
        return True
    return False


def resolve_actor(request: Request) -> Optional[dict[str, Any]]:
    provided = request.headers.get("X-Dashboard-Token", "").strip()
    if not WRITE_TOKEN and not ALT_ADMIN_TOKEN:
        if provided:
            member = db_store.verify_member_token(provided)
            if member:
                return {"isAdmin": False, "memberId": member["id"], "memberName": member["name"], "via": "member_token"}
        return {"isAdmin": True, "memberId": "frank", "memberName": "Frank", "via": "open_local"}

    if not provided:
        return None
    if _is_admin_token(provided):
        return {"isAdmin": True, "memberId": "frank", "memberName": "Frank", "via": "admin_token"}
    member = db_store.verify_member_token(provided)
    if member:
        return {"isAdmin": False, "memberId": member["id"], "memberName": member["name"], "via": "member_token"}
    return None


def _token_ok(provided: str) -> bool:
    if not WRITE_TOKEN and not ALT_ADMIN_TOKEN:
        return True
    if _is_admin_token(provided):
        return True
    return db_store.verify_member_token(provided) is not None


def require_write(request: Request) -> dict[str, Any]:
    actor = resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="請先輸入管理金鑰或成員金鑰解鎖操作權限")
    return actor


def require_admin(request: Request) -> dict[str, Any]:
    actor = require_write(request)
    if not actor.get("isAdmin"):
        raise HTTPException(status_code=403, detail="此操作僅限團隊管理員金鑰")
    return actor

BASE_DIR = Path(__file__).resolve().parent
STATIC_ALLOWLIST = {
    "index.html",
    "styles.css",
    "app.js",
    "v3-style.css",
    "v3-views.css",
    "v3-api.js",
    "v3-views.js",
    "v3-app.js",
    "office3d-v3-scene.js",
    "office3d-v3.js",
    "spline.html",
    "spline.css",
    "spline-app.js",
    "spline-studio3d.js",
    "diorama-textures.js",
    "diorama-scene.js",
    "diorama-clay-parts.js",
    "diorama-actors.js",
    "diorama-nav.js",
    "diorama-hd-stage.js",
    "sprint.html",
    "sprint.css",
    "sprint-app.js",
    "three.module.min.js",
    "sprites-pixel.js",
    "sprites-notebook.js",
    "sprites-clay.js",
    "stage-clay.js",
    "simulab-engine.js",
    "simulab-materials.js",
    "stage-simulab.js",
    "stage-lab3d.js",
    "studio-layout.json",
    "anatomy-inspector.js",
    "dashboard-data.js",
    "dashboard-data.json",
}

_subscribers: set[asyncio.Queue[str]] = set()
_last_known_revision: int = -1
_watcher_task: Optional[asyncio.Task] = None


def _format_sse(event: str, payload: dict[str, Any]) -> str:
    data = json.dumps(payload, ensure_ascii=False)
    return f"event: {event}\ndata: {data}\n\n"


async def _broadcast_state(force: bool = False) -> None:
    global _last_known_revision
    meta = await asyncio.to_thread(db_store.get_meta_brief)
    rev = int(meta.get("revision", 0))
    if not force and rev == _last_known_revision:
        return
    _last_known_revision = rev
    if not _subscribers:
        return
    state = await asyncio.to_thread(db_store.get_state, False)
    msg = _format_sse(
        "state_changed",
        {
            "revision": rev,
            "event": meta.get("lastEvent"),
            "state": state,
        },
    )
    dead: list[asyncio.Queue[str]] = []
    for q in list(_subscribers):
        try:
            if q.full():
                q.get_nowait()
            q.put_nowait(msg)
        except Exception:
            dead.append(q)
    for q in dead:
        _subscribers.discard(q)


async def _watch_mongo_revision() -> None:
    global _last_known_revision
    while True:
        try:
            await _broadcast_state(force=False)
        except asyncio.CancelledError:
            raise
        except Exception:
            pass
        await asyncio.sleep(1.5)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _last_known_revision, _watcher_task
    await asyncio.to_thread(db_store.ensure_indexes)
    await asyncio.to_thread(db_store.seed_from_json, False)
    await asyncio.to_thread(db_store.ensure_default_members)
    await asyncio.to_thread(db_store.sync_default_agents)
    meta = await asyncio.to_thread(db_store.get_meta_brief)
    _last_known_revision = int(meta.get("revision", 0))
    _watcher_task = asyncio.create_task(_watch_mongo_revision())
    try:
        yield
    finally:
        if _watcher_task:
            _watcher_task.cancel()
            try:
                await _watcher_task
            except asyncio.CancelledError:
                pass


app = FastAPI(title="Frank Agent Dashboard (Local MongoDB)", lifespan=lifespan)


class CreateTaskRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    agentId: str = "foreman"
    assigneeId: str = "frank"
    handoffNote: str = ""
    description: str = ""
    status: str = "todo"
    priority: str = "P1"
    site: str = "全局"
    branch: str = "待開 worktree"
    tags: list[str] = Field(default_factory=list)
    dispatch: str = "manual"
    sprintId: Optional[str] = None
    size: Optional[str] = None
    notify: bool = True


class UpdateTaskRequest(BaseModel):
    status: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    agentId: Optional[str] = None
    assigneeId: Optional[str] = None
    handoffNote: Optional[str] = None
    priority: Optional[str] = None
    site: Optional[str] = None
    branch: Optional[str] = None
    tags: Optional[list[str]] = None
    dispatch: Optional[str] = None
    sprintId: Optional[str] = None
    size: Optional[str] = None
    note: Optional[str] = None
    agentStatus: Optional[str] = None
    agentText: Optional[str] = None
    notify: bool = True


class UpdateSprintMetaRequest(BaseModel):
    goal: Optional[str] = Field(default=None, max_length=300)
    sprintId: Optional[str] = None


class AddSprintGoalRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    poRequest: str = Field(default="", max_length=300)
    status: str = Field(default="in_progress", max_length=24)
    dateLabel: Optional[str] = Field(default=None, max_length=40)
    goalId: Optional[str] = Field(default=None, max_length=24)
    sprintId: Optional[str] = None


class UpdateSprintGoalRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=160)
    poRequest: Optional[str] = Field(default=None, max_length=300)
    status: Optional[str] = Field(default=None, max_length=24)
    dateLabel: Optional[str] = Field(default=None, max_length=40)
    sprintId: Optional[str] = None


class AddRetroRequest(BaseModel):
    category: str
    text: str = Field(..., min_length=1, max_length=300)
    sprintId: Optional[str] = None


class AddIncrementRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    summary: str = Field(default="", max_length=600)
    goalId: Optional[str] = Field(default=None, max_length=24)
    deliverables: list[str] = Field(default_factory=list)
    links: list[dict[str, str]] = Field(default_factory=list)
    taskIds: list[str] = Field(default_factory=list)
    id: Optional[str] = Field(default=None, max_length=32)
    dateLabel: Optional[str] = None
    sprintId: Optional[str] = None


class UpdateIncrementRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=160)
    summary: Optional[str] = Field(default=None, max_length=600)
    goalId: Optional[str] = Field(default=None, max_length=24)
    deliverables: Optional[list[str]] = None
    links: Optional[list[dict[str, str]]] = None
    taskIds: Optional[list[str]] = None
    dateLabel: Optional[str] = None
    sprintId: Optional[str] = None


class SyncSprintBundleRequest(BaseModel):
    sprintId: str = Field(..., min_length=1, max_length=40)
    startDate: str = Field(..., min_length=8, max_length=10)
    endDate: str = Field(..., min_length=8, max_length=10)
    rangeLabel: str = Field(..., min_length=1, max_length=80)
    lengthDays: int = Field(default=14, ge=1, le=31)
    goal: str = Field(default="", max_length=300)
    goals: list[dict[str, Any]] = Field(default_factory=list)
    increments: list[dict[str, Any]] = Field(default_factory=list)
    retro: dict[str, Any] = Field(default_factory=dict)
    assignTaskIds: list[str] = Field(default_factory=list)
    deleteSprintIds: list[str] = Field(default_factory=list)


class UpdateAgentRequest(BaseModel):
    status: Optional[str] = None
    statusText: Optional[str] = None
    worktree: Optional[str] = None
    note: Optional[str] = None
    notify: bool = True


class ApproveTaskRequest(BaseModel):
    note: Optional[str] = None
    notify: bool = True


class RejectTaskRequest(BaseModel):
    note: str = ""
    requeue: bool = False
    notify: bool = True


class ReviewTaskRequest(BaseModel):
    decision: str = Field(..., pattern="^(approve|reject)$")
    note: str = Field(default="", max_length=500)
    notify: bool = True


class ClaimTaskRequest(BaseModel):
    note: Optional[str] = None
    memberId: Optional[str] = None
    deviceId: Optional[str] = None
    clientType: str = "antigravity"
    leaseMinutes: int = 30
    takeover: bool = False
    notify: bool = True


class HeartbeatTaskRequest(BaseModel):
    memberId: Optional[str] = None
    deviceId: Optional[str] = None
    leaseMinutes: int = 30
    note: Optional[str] = None


class ReleaseTaskRequest(BaseModel):
    memberId: Optional[str] = None
    deviceId: Optional[str] = None
    handoffNote: str = ""
    branch: Optional[str] = None
    targetStatus: str = "todo"
    notify: bool = False


class UpsertMemberRequest(BaseModel):
    id: str = Field(..., min_length=1, max_length=32)
    name: str = Field(..., min_length=1, max_length=40)
    role: str = Field(default="", max_length=60)
    color: str = Field(default="#0EA5E9", max_length=24)
    active: bool = True
    generateToken: bool = False


class RegisterDeviceRequest(BaseModel):
    deviceId: str = Field(..., min_length=1, max_length=64)
    memberId: Optional[str] = Field(default=None, max_length=32)
    label: str = Field(default="", max_length=48)
    clientType: str = Field(default="antigravity", max_length=32)
    osName: str = Field(default="", max_length=40)
    hostname: str = Field(default="", max_length=64)
    workspace: str = Field(default="", max_length=200)


class SaveReportRequest(BaseModel):
    markdown: str = Field(..., min_length=1)


class CreateLogRequest(BaseModel):
    agentId: str = "foreman"
    action: str = "通知"
    message: str = Field(..., min_length=1, max_length=500)
    taskId: Optional[str] = None
    notify: bool = True


class CreateJarvisCheckRequest(BaseModel):
    summary: str = Field(..., min_length=1, max_length=300)
    sitesOk: str = Field(default="5/5 正常", max_length=60)
    diskInfo: str = Field(default="", max_length=120)
    sslDays: Optional[float] = None
    blindSpots: list[dict[str, Any]] = Field(default_factory=list)
    actions: list[str] = Field(default_factory=list)
    notify: bool = False


class CreateInquiryRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    company: str = Field(default="", max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    teamSize: str = Field(default="", max_length=40)
    topic: str = Field(default="tech-exchange", max_length=40)
    timeline: str = Field(default="", max_length=60)
    message: str = Field(..., min_length=5, max_length=2000)
    website: str = Field(default="", max_length=200)


class UpdateInquiryRequest(BaseModel):
    status: Optional[str] = None
    note: Optional[str] = Field(default=None, max_length=1000)


class WakeCommandRequest(BaseModel):
    action: str = Field(..., min_length=1, max_length=24)
    color: str = Field(default="", max_length=24)


class WakeDevicePollRequest(BaseModel):
    deviceId: str = Field(default="atoms3u-main", max_length=64)
    firmwareVersion: str = Field(default="", max_length=32)
    rssi: Optional[int] = None
    usbSuspended: Optional[bool] = None
    ledColor: str = Field(default="", max_length=24)
    uptimeSec: Optional[int] = None


class WakeDeviceAckRequest(BaseModel):
    cmdId: str = Field(..., min_length=1, max_length=40)
    ok: bool = True
    message: str = Field(default="", max_length=240)
    deviceId: str = Field(default="atoms3u-main", max_length=64)
    usbSuspended: Optional[bool] = None
    ledColor: str = Field(default="", max_length=24)


def _valid_wake_tokens() -> list[str]:
    wake_tok = os.environ.get("WAKE_API_TOKEN", "").strip() or WAKE_API_TOKEN
    if wake_tok:
        return [wake_tok]
    tokens: list[str] = []
    for candidate in (
        os.environ.get("AGENT_DASHBOARD_WRITE_TOKEN", "").strip() or WRITE_TOKEN,
        os.environ.get("AGENT_DASHBOARD_ALT_TOKEN", "").strip() or ALT_ADMIN_TOKEN,
    ):
        if candidate:
            tokens.append(candidate)
    return tokens


def _extract_wake_token(request: Request) -> str:
    header_tok = request.headers.get("X-Wake-Token", "").strip()
    if header_tok:
        return header_tok
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return ""


def require_wake_auth(request: Request) -> None:
    provided = _extract_wake_token(request)
    valid_tokens = _valid_wake_tokens()
    if not provided or not valid_tokens or not any(hmac.compare_digest(provided, tok) for tok in valid_tokens):
        raise HTTPException(status_code=401, detail="請輸入正確的遠端喚醒存取密碼（Token）")


@app.get("/api/health")
async def api_health(response: Response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    try:
        info = await asyncio.to_thread(db_store.ping_mongo)
        info["sseClients"] = len(_subscribers)
        info["writeProtected"] = bool(WRITE_TOKEN)
        return info
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"MongoDB unreachable: {exc}")


@app.get("/api/auth/status")
async def api_auth_status(request: Request):
    actor = resolve_actor(request)
    return {
        "writeProtected": bool(WRITE_TOKEN),
        "unlocked": actor is not None,
        "isAdmin": bool(actor and actor.get("isAdmin")),
        "memberId": actor.get("memberId") if actor else None,
        "memberName": actor.get("memberName") if actor else None,
        "via": actor.get("via") if actor else None,
        "storage": db_store.STORAGE_LABEL,
    }


@app.post("/api/auth/verify")
async def api_auth_verify(request: Request):
    actor = resolve_actor(request)
    if not actor:
        raise HTTPException(status_code=401, detail="管理金鑰或成員金鑰錯誤")
    return {
        "ok": True,
        "unlocked": True,
        "isAdmin": bool(actor.get("isAdmin")),
        "memberId": actor.get("memberId"),
        "memberName": actor.get("memberName"),
        "via": actor.get("via"),
    }


@app.get("/api/state")
async def api_state(sprintId: Optional[str] = None):
    try:
        return await asyncio.to_thread(db_store.get_state, True, sprintId)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to read MongoDB: {exc}")


@app.get("/api/sprints")
async def api_list_sprints():
    try:
        items = await asyncio.to_thread(db_store.list_sprints)
        return {"count": len(items), "sprints": items}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Failed to list sprints: {exc}")


@app.get("/api/events")
async def api_events(request: Request):
    queue: asyncio.Queue[str] = asyncio.Queue(maxsize=16)
    _subscribers.add(queue)

    async def event_stream():
        try:
            meta = await asyncio.to_thread(db_store.get_meta_brief)
            yield _format_sse(
                "hello",
                {
                    "revision": int(meta.get("revision", 0)),
                    "db": db_store.DB_NAME,
                },
            )
            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield msg
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            _subscribers.discard(queue)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/dispatch/queue")
async def api_dispatch_queue(
    assignee: Optional[str] = None,
    include_unassigned: bool = True,
    include_handoff: bool = True,
    device_id: Optional[str] = None,
):
    tasks = await asyncio.to_thread(
        db_store.list_queued_tasks,
        assignee_id=assignee,
        include_unassigned=include_unassigned,
        include_handoff=include_handoff,
        device_id=device_id,
    )
    return {"count": len(tasks), "tasks": tasks}


@app.get("/api/tasks/{task_id}/report")
async def api_get_task_report(task_id: str):
    try:
        return await asyncio.to_thread(db_store.get_task_report, task_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/tasks")
async def api_create_task(payload: CreateTaskRequest, actor: dict[str, Any] = Depends(require_write)):
    try:
        result = await asyncio.to_thread(
            db_store.add_task,
            title=payload.title,
            agent_id=payload.agentId,
            assignee_id=payload.assigneeId,
            handoff_note=payload.handoffNote,
            description=payload.description,
            status=payload.status,
            priority=payload.priority,
            site=payload.site,
            branch=payload.branch,
            tags=payload.tags,
            dispatch=payload.dispatch,
            sprint_id=payload.sprintId,
            size=payload.size,
            notify=payload.notify,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.patch("/api/tasks/{task_id}")
async def api_update_task(
    task_id: str,
    payload: UpdateTaskRequest,
    actor: dict[str, Any] = Depends(require_write),
):
    try:
        result = await asyncio.to_thread(
            db_store.update_task,
            task_id,
            status=payload.status,
            title=payload.title,
            description=payload.description,
            agent_id=payload.agentId,
            assignee_id=payload.assigneeId,
            handoff_note=payload.handoffNote,
            completed_by_member=actor.get("memberId") if payload.status == "done" else None,
            priority=payload.priority,
            site=payload.site,
            branch=payload.branch,
            tags=payload.tags,
            dispatch=payload.dispatch,
            sprint_id=payload.sprintId,
            size=payload.size,
            note=payload.note,
            agent_status=payload.agentStatus,
            agent_text=payload.agentText,
            notify=payload.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/claim")
async def api_claim_task(
    task_id: str,
    payload: Optional[ClaimTaskRequest] = None,
    actor: dict[str, Any] = Depends(require_write),
):
    req = payload or ClaimTaskRequest()
    eff_member = req.memberId
    if not actor.get("isAdmin"):
        eff_member = actor["memberId"]
    elif req.deviceId and not eff_member:
        eff_member = actor.get("memberId") or "frank"
    try:
        result = await asyncio.to_thread(
            db_store.claim_task,
            task_id,
            note=req.note,
            member_id=eff_member,
            device_id=req.deviceId,
            client_type=req.clientType,
            lease_minutes=req.leaseMinutes,
            takeover=req.takeover,
            notify=req.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/heartbeat")
async def api_heartbeat_task(
    task_id: str,
    payload: Optional[HeartbeatTaskRequest] = None,
    actor: dict[str, Any] = Depends(require_write),
):
    req = payload or HeartbeatTaskRequest()
    eff_member = req.memberId if actor.get("isAdmin") and req.memberId else actor["memberId"]
    try:
        result = await asyncio.to_thread(
            db_store.heartbeat_task,
            task_id,
            member_id=eff_member,
            device_id=req.deviceId,
            lease_minutes=req.leaseMinutes,
            note=req.note,
            is_admin=bool(actor.get("isAdmin")),
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/release")
async def api_release_task(
    task_id: str,
    payload: Optional[ReleaseTaskRequest] = None,
    actor: dict[str, Any] = Depends(require_write),
):
    req = payload or ReleaseTaskRequest()
    eff_member = req.memberId if actor.get("isAdmin") and req.memberId else actor["memberId"]
    try:
        result = await asyncio.to_thread(
            db_store.release_task,
            task_id,
            member_id=eff_member,
            device_id=req.deviceId,
            handoff_note=req.handoffNote,
            branch=req.branch,
            target_status=req.targetStatus,
            is_admin=bool(actor.get("isAdmin")),
            notify=req.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.get("/api/members")
async def api_list_members():
    items = await asyncio.to_thread(db_store.list_members)
    return {"count": len(items), "members": items}


@app.post("/api/members", dependencies=[Depends(require_admin)])
async def api_upsert_member(payload: UpsertMemberRequest):
    try:
        result = await asyncio.to_thread(
            db_store.upsert_member,
            payload.id,
            name=payload.name,
            role=payload.role,
            color=payload.color,
            active=payload.active,
            generate_token=payload.generateToken,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/members/{member_id}/token", dependencies=[Depends(require_admin)])
async def api_rotate_member_token(member_id: str):
    try:
        result = await asyncio.to_thread(db_store.rotate_member_token, member_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/members/{member_id}/token", dependencies=[Depends(require_admin)])
async def api_revoke_member_token(member_id: str):
    try:
        result = await asyncio.to_thread(db_store.revoke_member_token, member_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/members/{member_id}", dependencies=[Depends(require_admin)])
async def api_delete_member(member_id: str):
    try:
        result = await asyncio.to_thread(db_store.delete_member, member_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.get("/api/devices")
async def api_list_devices(memberId: Optional[str] = None):
    items = await asyncio.to_thread(db_store.list_devices, member_id=memberId)
    return {"count": len(items), "devices": items}


@app.post("/api/devices/register")
async def api_register_device(
    payload: RegisterDeviceRequest,
    actor: dict[str, Any] = Depends(require_write),
):
    eff_member = payload.memberId if actor.get("isAdmin") and payload.memberId else actor["memberId"]
    try:
        result = await asyncio.to_thread(
            db_store.register_device,
            payload.deviceId,
            member_id=eff_member,
            label=payload.label,
            client_type=payload.clientType,
            os_name=payload.osName,
            hostname=payload.hostname,
            workspace=payload.workspace,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/devices/{device_id}")
async def api_delete_device(
    device_id: str,
    actor: dict[str, Any] = Depends(require_write),
):
    devices = await asyncio.to_thread(db_store.list_devices)
    target = next((d for d in devices if d.get("id") == device_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Device not found: {device_id}")
    if not actor.get("isAdmin") and target.get("memberId") != actor.get("memberId"):
        raise HTTPException(status_code=403, detail="僅能刪除本人名下裝置或使用管理員金鑰")
    result = await asyncio.to_thread(db_store.delete_device, device_id)
    await _broadcast_state(force=True)
    return result


@app.get("/api/onboarding.md")
async def api_onboarding_markdown(
    request: Request,
    memberId: Optional[str] = None,
    deviceId: Optional[str] = None,
    url: Optional[str] = None,
):
    md_path = BASE_DIR / "SCRUM-TEAM-ONBOARDING.md"
    if not md_path.exists():
        raise HTTPException(status_code=404, detail="Onboarding guide not found")
    text = md_path.read_text(encoding="utf-8")
    clean_mid = re.sub(r"[^a-z0-9._-]", "", (memberId or "").strip().lower())[:32] or "frank"
    clean_did = re.sub(r"[^a-zA-Z0-9._-]", "", (deviceId or "").strip())[:64] or f"{clean_mid}-nb"
    raw_url = (url or "").strip()
    if raw_url and (raw_url.startswith("https://") or raw_url.startswith("http://")):
        clean_url = re.sub(r"[^a-zA-Z0-9:/._-]", "", raw_url).rstrip("/")
    else:
        clean_url = str(request.base_url).rstrip("/")
    text = (
        text.replace("<DASHBOARD_URL>", clean_url)
        .replace("<MEMBER_ID>", clean_mid)
        .replace("<DEVICE_ID>", clean_did)
    )
    return PlainTextResponse(text, media_type="text/markdown; charset=utf-8", headers={"Cache-Control": "no-store"})


@app.get("/api/client/dashboard_client.py")
async def api_client_script():
    cli_path = BASE_DIR / "dashboard_client.py"
    if not cli_path.exists():
        raise HTTPException(status_code=404, detail="Client script not found")
    return PlainTextResponse(
        cli_path.read_text(encoding="utf-8"),
        media_type="text/x-python; charset=utf-8",
        headers={
            "Cache-Control": "no-store",
            "Content-Disposition": 'attachment; filename="dashboard_client.py"',
        },
    )


@app.put("/api/tasks/{task_id}/report", dependencies=[Depends(require_write)])
async def api_save_task_report(task_id: str, payload: SaveReportRequest):
    try:
        result = await asyncio.to_thread(db_store.save_task_report, task_id, payload.markdown)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/approve", dependencies=[Depends(require_admin)])
async def api_approve_task(task_id: str, payload: Optional[ApproveTaskRequest] = None):
    req = payload or ApproveTaskRequest()
    try:
        result = await asyncio.to_thread(
            db_store.approve_task,
            task_id,
            note=req.note,
            notify=req.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/reject", dependencies=[Depends(require_admin)])
async def api_reject_task(task_id: str, payload: Optional[RejectTaskRequest] = None):
    req = payload or RejectTaskRequest()
    try:
        result = await asyncio.to_thread(
            db_store.reject_task,
            task_id,
            note=req.note,
            requeue=req.requeue,
            notify=req.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/tasks/{task_id}/review")
@app.patch("/api/tasks/{task_id}/review")
async def api_review_task(
    task_id: str,
    payload: ReviewTaskRequest,
    actor: dict[str, Any] = Depends(require_write),
):
    try:
        result = await asyncio.to_thread(
            db_store.review_task,
            task_id,
            decision=payload.decision,
            note=payload.note,
            reviewer_id=actor.get("memberId"),
            notify=payload.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/tasks/{task_id}", dependencies=[Depends(require_admin)])
async def api_delete_task(task_id: str):
    try:
        result = await asyncio.to_thread(db_store.delete_task, task_id, notify=False)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/agents", dependencies=[Depends(require_write)])
async def api_upsert_agent(request: Request):
    body = await request.json()
    try:
        result = await asyncio.to_thread(db_store.upsert_agent, body)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.patch("/api/agents/{agent_id}", dependencies=[Depends(require_write)])
async def api_update_agent(agent_id: str, payload: UpdateAgentRequest):
    try:
        result = await asyncio.to_thread(
            db_store.update_agent,
            agent_id,
            status=payload.status,
            status_text=payload.statusText,
            worktree=payload.worktree,
            note=payload.note,
            notify=payload.notify,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/logs", dependencies=[Depends(require_write)])
async def api_create_log(payload: CreateLogRequest):
    result = await asyncio.to_thread(
        db_store.add_log,
        agent_id=payload.agentId,
        action=payload.action,
        message=payload.message,
        task_id=payload.taskId,
        notify=payload.notify,
    )
    await _broadcast_state(force=True)
    return result


@app.post("/api/jarvis/check", dependencies=[Depends(require_write)])
async def api_create_jarvis_check(payload: CreateJarvisCheckRequest):
    result = await asyncio.to_thread(
        db_store.add_jarvis_check,
        summary=payload.summary,
        sites_ok=payload.sitesOk,
        disk_info=payload.diskInfo,
        ssl_days=payload.sslDays,
        blind_spots=payload.blindSpots,
        actions=payload.actions,
        notify=payload.notify,
    )
    await _broadcast_state(force=True)
    return result


@app.post("/api/import-snapshot", dependencies=[Depends(require_admin)])
async def api_import_snapshot(request: Request):
    snapshot = await request.json()
    result = await asyncio.to_thread(db_store.import_full_snapshot, snapshot)
    await _broadcast_state(force=True)
    return result


@app.patch("/api/sprint/meta", dependencies=[Depends(require_write)])
async def api_update_sprint_meta(payload: UpdateSprintMetaRequest):
    result = await asyncio.to_thread(
        db_store.update_sprint_meta,
        goal=payload.goal,
        sprint_id=payload.sprintId,
    )
    await _broadcast_state(force=True)
    return result


@app.post("/api/sprint/goals", dependencies=[Depends(require_write)])
async def api_add_sprint_goal(payload: AddSprintGoalRequest):
    try:
        result = await asyncio.to_thread(
            db_store.add_sprint_goal,
            payload.title,
            po_request=payload.poRequest,
            status=payload.status,
            date_label=payload.dateLabel,
            goal_id=payload.goalId,
            sprint_id=payload.sprintId,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.patch("/api/sprint/goals/{goal_id}", dependencies=[Depends(require_write)])
async def api_update_sprint_goal(goal_id: str, payload: UpdateSprintGoalRequest):
    try:
        result = await asyncio.to_thread(
            db_store.update_sprint_goal,
            goal_id,
            title=payload.title,
            po_request=payload.poRequest,
            status=payload.status,
            date_label=payload.dateLabel,
            sprint_id=payload.sprintId,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/sprint/goals/{goal_id}", dependencies=[Depends(require_write)])
async def api_delete_sprint_goal(goal_id: str, sprintId: Optional[str] = None):
    result = await asyncio.to_thread(
        db_store.delete_sprint_goal,
        goal_id,
        sprint_id=sprintId,
    )
    await _broadcast_state(force=True)
    return result


@app.post("/api/sprint/retro", dependencies=[Depends(require_write)])
async def api_add_sprint_retro(payload: AddRetroRequest):
    try:
        result = await asyncio.to_thread(
            db_store.add_retro_item,
            payload.category,
            payload.text,
            sprint_id=payload.sprintId,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/sprint/retro/{category}/{item_id}", dependencies=[Depends(require_write)])
async def api_delete_sprint_retro(category: str, item_id: str, sprintId: Optional[str] = None):
    try:
        result = await asyncio.to_thread(
            db_store.delete_retro_item,
            category,
            item_id,
            sprint_id=sprintId,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/sprint/increments", dependencies=[Depends(require_write)])
async def api_add_sprint_increment(payload: AddIncrementRequest):
    try:
        result = await asyncio.to_thread(
            db_store.add_increment,
            payload.title,
            payload.summary,
            payload.taskIds,
            goal_id=payload.goalId,
            deliverables=payload.deliverables,
            links=payload.links,
            inc_id=payload.id,
            date_label=payload.dateLabel,
            sprint_id=payload.sprintId,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.patch("/api/sprint/increments/{inc_id}", dependencies=[Depends(require_write)])
async def api_update_sprint_increment(inc_id: str, payload: UpdateIncrementRequest):
    try:
        result = await asyncio.to_thread(
            db_store.update_increment,
            inc_id,
            title=payload.title,
            summary=payload.summary,
            goal_id=payload.goalId,
            deliverables=payload.deliverables,
            links=payload.links,
            task_ids=payload.taskIds,
            date_label=payload.dateLabel,
            sprint_id=payload.sprintId,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.delete("/api/sprint/increments/{inc_id}", dependencies=[Depends(require_write)])
async def api_delete_sprint_increment(inc_id: str, sprintId: Optional[str] = None):
    result = await asyncio.to_thread(
        db_store.delete_increment,
        inc_id,
        sprint_id=sprintId,
    )
    await _broadcast_state(force=True)
    return result


@app.put("/api/sprint/sync", dependencies=[Depends(require_write)])
async def api_sync_sprint_bundle(payload: SyncSprintBundleRequest):
    try:
        result = await asyncio.to_thread(
            db_store.sync_sprint_bundle,
            sprint_id=payload.sprintId,
            start_date=payload.startDate,
            end_date=payload.endDate,
            range_label=payload.rangeLabel,
            goal=payload.goal,
            goals=payload.goals,
            increments=payload.increments,
            retro=payload.retro,
            length_days=payload.lengthDays,
            assign_task_ids=payload.assignTaskIds,
            delete_sprint_ids=payload.deleteSprintIds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    await _broadcast_state(force=True)
    return result


@app.post("/api/public/inquiries", status_code=201)
async def api_create_public_inquiry(payload: CreateInquiryRequest, request: Request):
    # 蜜罐欄位：機器人填寫時靜默成功但不入庫、不通知
    if payload.website.strip():
        return {
            "ok": True,
            "id": "INQ-RECEIVED",
            "message": "已收到您的合作洽談，將於 1～2 個工作天內回覆。",
        }

    client_ip = _extract_client_ip(request)
    if not _check_inquiry_rate_limit(client_ip):
        raise HTTPException(
            status_code=429,
            detail="送出次數過於頻繁，請稍候再試，或直接來信 frank210@gmail.com",
        )

    user_agent = request.headers.get("User-Agent", "")
    try:
        result = await asyncio.to_thread(
            db_store.create_portfolio_inquiry,
            name=payload.name,
            company=payload.company,
            email=payload.email,
            team_size=payload.teamSize,
            topic=payload.topic,
            timeline=payload.timeline,
            message=payload.message,
            source_ip=client_ip,
            user_agent=user_agent,
            notify=True,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    inq = result["inquiry"]
    asyncio.create_task(asyncio.to_thread(db_store.dispatch_inquiry_webhook, inq))
    await _broadcast_state(force=True)
    return {
        "ok": True,
        "id": inq["id"],
        "displayAt": inq["displayAt"],
        "topicLabel": inq["topicLabel"],
        "message": f"已收到您的合作洽談（編號 {inq['id']}），將於 1～2 個工作天內回覆至 {inq['email']}。",
    }


@app.get("/api/inquiries", dependencies=[Depends(require_write)])
async def api_list_inquiries(status: Optional[str] = None, limit: int = 50):
    try:
        items = await asyncio.to_thread(
            db_store.list_portfolio_inquiries,
            status=status,
            limit=limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"count": len(items), "inquiries": items}


@app.patch("/api/inquiries/{inquiry_id}", dependencies=[Depends(require_write)])
async def api_update_inquiry(inquiry_id: str, payload: UpdateInquiryRequest):
    try:
        return await asyncio.to_thread(
            db_store.update_portfolio_inquiry,
            inquiry_id,
            status=payload.status,
            note=payload.note,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.delete("/api/inquiries/{inquiry_id}", dependencies=[Depends(require_write)])
async def api_delete_inquiry(inquiry_id: str):
    try:
        return await asyncio.to_thread(db_store.delete_portfolio_inquiry, inquiry_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/wake/status", dependencies=[Depends(require_wake_auth)])
async def api_wake_status():
    return await asyncio.to_thread(wake_store.get_wake_status)


@app.post("/api/wake/command", dependencies=[Depends(require_wake_auth)])
async def api_wake_command(payload: WakeCommandRequest):
    try:
        return await asyncio.to_thread(
            wake_store.enqueue_wake_command,
            payload.action,
            color=payload.color,
            source="web",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/wake/device/poll", dependencies=[Depends(require_wake_auth)])
async def api_wake_device_poll(request: Request, payload: Optional[WakeDevicePollRequest] = None):
    req = payload or WakeDevicePollRequest()
    return await asyncio.to_thread(
        wake_store.poll_wake_device,
        device_id=req.deviceId,
        firmware_version=req.firmwareVersion,
        rssi=req.rssi,
        usb_suspended=req.usbSuspended,
        led_color=req.ledColor,
        uptime_sec=req.uptimeSec,
        client_ip=_extract_client_ip(request),
    )


@app.post("/api/wake/device/ack", dependencies=[Depends(require_wake_auth)])
async def api_wake_device_ack(payload: WakeDeviceAckRequest):
    try:
        return await asyncio.to_thread(
            wake_store.ack_wake_command,
            payload.cmdId,
            ok=payload.ok,
            message=payload.message,
            device_id=payload.deviceId,
            usb_suspended=payload.usbSuspended,
            led_color=payload.ledColor,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/")
async def serve_root():
    return FileResponse(BASE_DIR / "index.html", headers={"Cache-Control": "no-store"})


@app.get("/spline")
async def serve_spline_dashboard():
    return FileResponse(BASE_DIR / "spline.html", headers={"Cache-Control": "no-store"})


@app.get("/sprint")
async def serve_sprint_dashboard():
    return FileResponse(BASE_DIR / "sprint.html", headers={"Cache-Control": "no-store"})


@app.get("/assets/diorama-hd/{filepath:path}")
async def serve_diorama_hd_asset(filepath: str):
    if not re.fullmatch(r"(?:(?:actors|occluders)/)?[a-z0-9_-]+\.webp", filepath):
        raise HTTPException(status_code=404, detail="Not found")
    hd_dir = (BASE_DIR / "assets" / "diorama-hd").resolve()
    path = (hd_dir / filepath).resolve()
    try:
        path.relative_to(hd_dir)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path, media_type="image/webp", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/assets/clay/{filename}")
async def serve_clay_asset(filename: str):
    if not re.fullmatch(r"[a-z0-9_-]+\.webp", filename):
        raise HTTPException(status_code=404, detail="Not found")
    clay_dir = (BASE_DIR / "assets" / "clay").resolve()
    path = (clay_dir / filename).resolve()
    try:
        path.relative_to(clay_dir)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path, media_type="image/webp", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/{filename}")
async def serve_static(filename: str):
    is_allowed_static = filename in STATIC_ALLOWLIST
    is_local_spline = bool(re.fullmatch(r"[A-Za-z0-9._-]+\.splinecode", filename)) and ".." not in filename
    if not (is_allowed_static or is_local_spline):
        raise HTTPException(status_code=404, detail="Not found")
    path = (BASE_DIR / filename).resolve()
    try:
        path.relative_to(BASE_DIR)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    media_type = "application/octet-stream" if filename.endswith(".splinecode") else None
    return FileResponse(path, media_type=media_type, headers={"Cache-Control": "no-store"})
