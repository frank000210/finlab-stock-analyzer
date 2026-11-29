"""四關看盤台（Ignition Desk）API 端點。"""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from ..analysis.ignition_desk import get_stock_extras, get_stock_ignition_detail, scan_ignition_pool

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/ignition-desk", tags=["ignition-desk"])


@router.get("/scan")
async def scan_ignition_desk(
    symbols: Optional[str] = Query(default=None, description="逗號分隔自訂掃描代號"),
    min_drawdown: Optional[float] = Query(default=None, ge=0, le=90),
    max_box_amp: Optional[float] = Query(default=None, ge=1, le=100),
    stop_buffer: Optional[float] = Query(default=None, ge=0, le=20),
    max_safe_stop: Optional[float] = Query(default=None, ge=1, le=50),
    min_inst_days: Optional[int] = Query(default=None, ge=1, le=20),
    force: bool = Query(default=False),
):
    """掃描候選股四關邏輯符合度、漏斗統計與大盤風險建議。"""
    sym_list = [s.strip() for s in symbols.split(",") if s.strip()] if symbols else None
    cfg = {
        "min_drawdown_pct": min_drawdown,
        "max_box_amp_pct": max_box_amp,
        "stop_buffer_pct": stop_buffer,
        "max_safe_stop_pct": max_safe_stop,
        "min_inst_buy_days": min_inst_days,
    }
    try:
        data = await scan_ignition_pool(symbols=sym_list, cfg=cfg, force=force)
        return {"success": True, "data": data}
    except Exception as exc:
        logger.exception("scan_ignition_desk failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/detail/{symbol}")
async def get_ignition_detail(
    symbol: str,
    period: str = Query(default="1d", pattern="^(1d|1w|1mo)$"),
    min_drawdown: Optional[float] = Query(default=None, ge=0, le=90),
    max_box_amp: Optional[float] = Query(default=None, ge=1, le=100),
    stop_buffer: Optional[float] = Query(default=None, ge=0, le=20),
    max_safe_stop: Optional[float] = Query(default=None, ge=1, le=50),
    min_inst_days: Optional[int] = Query(default=None, ge=1, le=20),
    force: bool = Query(default=False),
):
    """取得單股四關檢核細節、EMA200/SSL/箱型與 QQE MOD 圖表序列。"""
    cfg = {
        "min_drawdown_pct": min_drawdown,
        "max_box_amp_pct": max_box_amp,
        "stop_buffer_pct": stop_buffer,
        "max_safe_stop_pct": max_safe_stop,
        "min_inst_buy_days": min_inst_days,
    }
    try:
        data = await get_stock_ignition_detail(symbol, period=period, cfg=cfg, force=force)
        return {"success": True, "data": data}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.exception("get_ignition_detail failed for %s", symbol)
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/extras/{symbol}")
async def get_ignition_extras(symbol: str, force: bool = Query(default=False)):
    """取得單股近 5 日三大法人與大戶籌碼、支撐壓力、基本面與 30 天行事曆／新聞。"""
    try:
        data = await get_stock_extras(symbol, force=force)
        return {"success": True, "data": data}
    except Exception as exc:
        logger.exception("get_ignition_extras failed for %s", symbol)
        raise HTTPException(status_code=500, detail=str(exc))
