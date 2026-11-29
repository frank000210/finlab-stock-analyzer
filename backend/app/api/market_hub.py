"""大盤一頁通（Market Hub）API 端點。"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel

from ..analysis.market_hub import get_market_hub_overview, summarize_market_news_ai
from ..llm import LLMUnavailable, check_llm_rate_limit, is_llm_configured

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/market-hub", tags=["market-hub"])


class NewsSummaryReq(BaseModel):
    articles: list[dict[str, Any]] = []


@router.get("/overview")
async def market_hub_overview(force: bool = Query(default=False)):
    """回傳大盤一頁通所需支撐壓力、法人現貨/期貨5日、30日行事曆、新聞與美股輪動。"""
    try:
        data = await get_market_hub_overview(force=force)
        return {"success": True, "data": data}
    except Exception as exc:
        logger.exception("market_hub_overview failed")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/news-summary", dependencies=[Depends(check_llm_rate_limit)])
async def market_hub_news_summary(payload: NewsSummaryReq = Body(...)):
    """選按式大盤新聞 AI 重點整理。"""
    if not is_llm_configured():
        raise HTTPException(status_code=503, detail="AI 服務尚未設定")
    try:
        data = await summarize_market_news_ai(payload.articles)
        return {"success": True, "data": data}
    except LLMUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        logger.exception("market_hub_news_summary failed")
        raise HTTPException(status_code=502, detail=f"新聞摘要產生失敗：{exc}")
