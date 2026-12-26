"""FinLab 16:9 即時互動 AI 戰情室 HUD 與當沖轉折預警 API 端點。"""

from __future__ import annotations

import logging
from typing import Any, Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from ..analysis.hud_realtime import (
    delete_turning_point,
    get_hud_realtime_snapshot,
    get_turning_point_profile,
    list_turning_points,
    save_turning_point,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/hud", tags=["hud"])


class TurningPointCreate(BaseModel):
    symbol: str = Field(..., min_length=1, max_length=12)
    direction: Literal["UP_TURN", "DOWN_TURN"]
    price: float = Field(..., gt=0)
    source: Literal["manual", "auto"] = "manual"
    note: str = Field(default="", max_length=160)
    features: dict[str, Any] = Field(default_factory=dict)


@router.get("/realtime")
async def get_hud_realtime(
    symbols: Optional[str] = Query(default=None, description="逗號分隔台股代號；空值讀取觀察名單／預設池"),
    simulate: int = Query(default=0, ge=0, le=1, description="1=啟用盤中跳價／爆量／轉折預警模擬演練"),
    threshold: int = Query(default=75, ge=50, le=95, description="預先告警相似度門檻 (%)"),
):
    """取得 AI 戰情室 HUD 即時價量、6 道風控閘門與當沖轉折預警快照（5 秒共用快取）。"""
    try:
        data = await get_hud_realtime_snapshot(
            symbols=symbols,
            simulate=bool(simulate),
            threshold=threshold,
        )
        return {"success": True, "data": data}
    except Exception as exc:
        logger.exception("get_hud_realtime failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/turning-points")
async def create_turning_point(body: TurningPointCreate):
    """記錄觀察名單個股向上／向下轉折點與完整 7 維量化特徵快照。"""
    try:
        doc = await save_turning_point(
            symbol=body.symbol,
            direction=body.direction,
            price=body.price,
            features=body.features,
            source=body.source,
            note=body.note,
        )
        return {"success": True, "data": doc}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("create_turning_point failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/turning-points")
async def get_turning_points(
    symbol: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
):
    """查詢已記錄的轉折點特徵歷史（支援單股或全觀察名單）。"""
    try:
        items = await list_turning_points(symbol=symbol, limit=limit)
        return {"success": True, "data": {"items": items}}
    except Exception as exc:
        logger.exception("get_turning_points failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/turning-points/profile")
async def get_turning_profile(symbol: Optional[str] = Query(default=None)):
    """取得指定個股（或全觀察名單）向上 vs 向下轉折特徵統計對照卡。"""
    try:
        profile = await get_turning_point_profile(symbol=symbol)
        return {"success": True, "data": profile}
    except Exception as exc:
        logger.exception("get_turning_profile failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.delete("/turning-points/{record_id}")
async def remove_turning_point(record_id: str):
    """刪除誤標的轉折點特徵紀錄。"""
    try:
        deleted = await delete_turning_point(record_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="找不到指定的轉折點紀錄")
        return {"success": True, "data": {"deleted": True, "id": record_id}}
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("remove_turning_point failed for %s", record_id)
        raise HTTPException(status_code=500, detail=str(exc))
