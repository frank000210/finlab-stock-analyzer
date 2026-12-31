"""元富方案 1（SIMULATION 模擬版）AI 盤前條件單核准中心與本機 PC 執行器 API。

權限雙重隔離：
1. 管理員端點（提案產生、審核、撤單、白名單/風控上限設定、緊急煞車）一律鎖 `Depends(require_admin)`，
   支援 Google 帳號驗證（`/api/v1/auth/google/verify`）與管理員 JWT。
2. 本機 PC 執行器端點（`/executor/heartbeat`、`/executor/armed`、`/executor/report-fill`）一律鎖獨立
   `X-Executor-Token`（讀 `AUTO_TRADE_EXECUTOR_TOKEN`），絕無權審核提案或修改風控白名單/上限。
"""

from __future__ import annotations

import hmac
import logging
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field

from ..config.settings import get_settings
from ..trade.auto_trade import (
    EXECUTION_MODE,
    AutoTradeConflictError,
    AutoTradeNotFoundError,
    AutoTradeValidationError,
    approve_order,
    cancel_order,
    create_manual_order,
    generate_proposals,
    get_overview,
    list_armed_for_executor,
    push_live_quotes,
    record_heartbeat,
    reject_order,
    report_executor_fill,
    set_kill_switch,
    update_config,
)
from .admin import require_admin

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/auto-trade", tags=["auto-trade"])


# ───────────────────────── 本機執行器專用 Token 驗證 ─────────────────────────


async def require_executor(
    token: Optional[str] = Header(default=None, alias="X-Executor-Token"),
) -> str:
    expected = get_settings().auto_trade_executor_token.strip()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="AUTO_TRADE_EXECUTOR_TOKEN 尚未設定，本機執行器介面停用中。",
        )
    if not token or not hmac.compare_digest(token.strip().encode("utf-8"), expected.encode("utf-8")):
        logger.warning("require_executor: invalid or missing X-Executor-Token rejected")
        raise HTTPException(status_code=401, detail="Invalid or missing executor token.")
    return "local-executor"


# ───────────────────────── Request Schemas ─────────────────────────


class ConfigUpdatePayload(BaseModel):
    mode: Optional[str] = None
    whitelist: Optional[list[str]] = None
    initial_capital: Optional[float] = Field(default=None, gt=0)
    max_order_amount: Optional[float] = Field(default=None, gt=0)
    max_daily_amount: Optional[float] = Field(default=None, gt=0)


class KillSwitchPayload(BaseModel):
    paused: bool
    reason: str = Field(default="", max_length=160)


class ManualOrderPayload(BaseModel):
    symbol: str = Field(..., min_length=1, max_length=12)
    name: Optional[str] = Field(default=None, max_length=40)
    side: Literal["BUY", "SELL"] = "BUY"
    condition_op: Literal["<=", ">="] = "<="
    trigger_price: float = Field(..., gt=0)
    quantity: int = Field(..., gt=0)
    stop_loss_price: Optional[float] = None
    take_profit_price: Optional[float] = None
    valid_until: Optional[str] = None
    reasoning: str = Field(default="管理員手動建立條件單", max_length=300)
    mode: str = EXECUTION_MODE


class ApproveOrderPayload(BaseModel):
    trigger_price: Optional[float] = Field(default=None, gt=0)
    quantity: Optional[int] = Field(default=None, gt=0)
    stop_loss_price: Optional[float] = None
    take_profit_price: Optional[float] = None
    condition_op: Optional[Literal["<=", ">="]] = None
    mode: Optional[str] = None


class ReasonPayload(BaseModel):
    reason: str = Field(default="", max_length=200)


class HeartbeatPayload(BaseModel):
    host: str = Field(default="windows-pc", max_length=80)
    broker_name: str = Field(default="SimBroker", max_length=40)
    note: str = Field(default="", max_length=160)
    mode: str = EXECUTION_MODE


class ReportFillPayload(BaseModel):
    order_id: str = Field(..., min_length=1, max_length=64)
    event: Literal["FILL", "CLOSE"] = "FILL"
    price: float = Field(..., gt=0)
    reason: str = Field(default="", max_length=120)
    broker_name: str = Field(default="SimBroker", max_length=40)
    mode: str = EXECUTION_MODE


class LiveQuoteItem(BaseModel):
    symbol: str = Field(..., min_length=1, max_length=12)
    name: Optional[str] = Field(default=None, max_length=40)
    date: Optional[str] = Field(default=None, max_length=20)
    reference_price: Optional[float] = None
    last_price: Optional[float] = None
    close_price: Optional[float] = None
    change: Optional[float] = None
    change_percent: Optional[float] = None
    total_volume: Optional[int] = None
    bid_price: Optional[float] = None
    ask_price: Optional[float] = None
    quote_time: Optional[str] = Field(default=None, max_length=32)
    source: str = Field(default="TAISHIN_NOVA_READONLY", max_length=48)


class PushQuotesPayload(BaseModel):
    quotes: list[LiveQuoteItem] = Field(default_factory=list, max_length=50)
    runner_mode: str = Field(default=EXECUTION_MODE, max_length=32)
    market_open: bool = False
    pushed_at: Optional[str] = Field(default=None, max_length=40)
    host: Optional[str] = Field(default=None, max_length=80)


def _actor_label(admin: dict) -> str:
    return str(admin.get("email") or admin.get("name") or "admin")


def _raise_mapped(exc: Exception) -> None:
    if isinstance(exc, AutoTradeValidationError):
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if isinstance(exc, AutoTradeNotFoundError):
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if isinstance(exc, AutoTradeConflictError):
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    raise exc


# ───────────────────────── 管理員端點（鎖 require_admin） ─────────────────────────


@router.get("/overview")
async def api_overview(
    status: Optional[str] = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    try:
        data = await get_overview(status=status)
        return {"success": True, "data": data}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade overview failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.put("/config")
async def api_update_config(
    payload: ConfigUpdatePayload,
    admin: dict = Depends(require_admin),
):
    try:
        cfg = await update_config(payload.model_dump(exclude_unset=True), actor=_actor_label(admin))
        return {"success": True, "data": cfg}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade config update failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/kill-switch")
async def api_kill_switch(
    payload: KillSwitchPayload,
    admin: dict = Depends(require_admin),
):
    try:
        cfg = await set_kill_switch(payload.paused, actor=_actor_label(admin), reason=payload.reason)
        return {"success": True, "data": cfg}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade kill-switch failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/proposals/generate")
async def api_generate_proposals(admin: dict = Depends(require_admin)):
    try:
        res = await generate_proposals(actor=_actor_label(admin))
        return {"success": True, "data": res}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade proposals generate failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/orders/manual")
async def api_create_manual_order(
    payload: ManualOrderPayload,
    admin: dict = Depends(require_admin),
):
    try:
        order = await create_manual_order(payload.model_dump(), actor=_actor_label(admin))
        return {"success": True, "data": order}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade manual order failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/orders/{order_id}/approve")
async def api_approve_order(
    order_id: str,
    payload: Optional[ApproveOrderPayload] = None,
    admin: dict = Depends(require_admin),
):
    try:
        overrides = payload.model_dump(exclude_unset=True) if payload else {}
        order = await approve_order(order_id, overrides=overrides, actor=_actor_label(admin))
        return {"success": True, "data": order}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade approve failed for %s", order_id)
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/orders/{order_id}/reject")
async def api_reject_order(
    order_id: str,
    payload: Optional[ReasonPayload] = None,
    admin: dict = Depends(require_admin),
):
    try:
        order = await reject_order(order_id, reason=(payload.reason if payload else ""), actor=_actor_label(admin))
        return {"success": True, "data": order}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade reject failed for %s", order_id)
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/orders/{order_id}/cancel")
async def api_cancel_order(
    order_id: str,
    payload: Optional[ReasonPayload] = None,
    admin: dict = Depends(require_admin),
):
    try:
        order = await cancel_order(order_id, reason=(payload.reason if payload else ""), actor=_actor_label(admin))
        return {"success": True, "data": order}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("auto-trade cancel failed for %s", order_id)
        raise HTTPException(status_code=500, detail=str(exc))


# ───────────────────────── 本機 PC 執行器專用端點（鎖 X-Executor-Token） ─────────────────────────


@router.post("/executor/heartbeat", dependencies=[Depends(require_executor)])
async def api_executor_heartbeat(payload: HeartbeatPayload):
    try:
        res = await record_heartbeat(
            host=payload.host,
            broker_name=payload.broker_name,
            note=payload.note,
            mode=payload.mode,
        )
        return {"success": True, "data": res}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("executor heartbeat failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/executor/armed", dependencies=[Depends(require_executor)])
async def api_executor_armed():
    try:
        data = await list_armed_for_executor()
        return {"success": True, "data": data}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("executor armed failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/executor/report-fill", dependencies=[Depends(require_executor)])
async def api_executor_report_fill(payload: ReportFillPayload):
    try:
        order = await report_executor_fill(payload.model_dump())
        return {"success": True, "data": order}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("executor report-fill failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/quotes/push", dependencies=[Depends(require_executor)])
async def api_push_live_quotes(payload: PushQuotesPayload):
    try:
        res = await push_live_quotes(payload.model_dump())
        return {"success": True, "data": res}
    except Exception as exc:
        _raise_mapped(exc)
        logger.exception("live quotes push failed")
        raise HTTPException(status_code=500, detail=str(exc))
