"""FinLab 16:9 即時互動 AI 戰情室 HUD 與當沖轉折預警引擎。

設計重點（零消耗 FinMind 額度）：
1. 盤中（週一～週五 09:00–13:35 台北時間）優先批次呼叫證交所／櫃買 MIS 即時報價，
   失敗自動備援鉅亨網（CNYES），休市或離線自動讀取本地 MongoDB `md_price` 盤後資料。
2. 5 秒共用記憶體快取，避免多位使用者或輪詢重複打上游 API。
3. 維護記憶體內日內 5 秒環狀緩衝（每檔最多 360 筆），即時計算 7 維量化特徵：
   delta_vol / vol_surge_ratio / est_vol_ratio / vwap_dev_pct /
   price_velocity_pct / rebound_from_low_pct / pullback_from_high_pct / orderbook_imbalance，
   並結合 DB `atr_14`（2×ATR 停損）與 `ma20_bias_pct`。
4. 觀察名單個股「向上／向下轉折點特徵庫（MongoDB `hud_turning_points`）」：
   支援手動／自動記錄轉折特徵快照、統計對照檔與盤中相似度預先告警（Pre-Alert）。
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
import uuid
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Literal, Optional

import httpx

from ..data import stock_store
from ..data.us_symbols import is_tw_symbol, normalize_symbol

logger = logging.getLogger(__name__)

TAIPEI_TZ = timezone(timedelta(hours=8))

TWSE_MIS_URL = "https://mis.twse.com.tw/stock/api/getStockInfo.jsp"
CNYES_QUOTE_URL = "https://ws.api.cnyes.com/ws/api/v1/quote/quotes"
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    "Referer": "https://mis.twse.com.tw/stock/fibest.jsp",
}

DEFAULT_WATCH_SYMBOLS: list[str] = [
    "2330", "2454", "2317", "2382", "2308", "3017", "3231", "2603",
]

_BUILTIN_NAMES: dict[str, str] = {
    "2330": "台積電",
    "2454": "聯發科",
    "2317": "鴻海",
    "2382": "廣達",
    "2308": "台達電",
    "3017": "奇鋐",
    "3231": "緯創",
    "2603": "長榮",
    "2881": "富邦金",
    "2882": "國泰金",
    "2891": "中信金",
    "2303": "聯電",
    "3711": "日月光投控",
    "2379": "瑞昱",
    "3034": "聯詠",
    "2357": "華碩",
    "2376": "技嘉",
    "6669": "緯穎",
    "3661": "世芯-KY",
    "2412": "中華電",
    "0050": "元大台灣50",
    "0056": "元大高股息",
    "00878": "國泰永續高股息",
    "5521": "工信",
    "2548": "華固",
    "6757": "台灣虎航",
}

_BUILTIN_REF_QUOTES: dict[str, dict[str, float]] = {
    "2330": {"close": 1065.0, "atr_14": 22.0, "ma20": 1038.0, "avg_vol_5d_lots": 34500.0},
    "2454": {"close": 1390.0, "atr_14": 34.0, "ma20": 1345.0, "avg_vol_5d_lots": 8200.0},
    "2317": {"close": 186.5, "atr_14": 4.5, "ma20": 182.0, "avg_vol_5d_lots": 58000.0},
    "2382": {"close": 284.0, "atr_14": 7.8, "ma20": 279.0, "avg_vol_5d_lots": 21500.0},
    "2308": {"close": 398.0, "atr_14": 9.2, "ma20": 389.0, "avg_vol_5d_lots": 9600.0},
    "3017": {"close": 628.0, "atr_14": 19.5, "ma20": 605.0, "avg_vol_5d_lots": 11200.0},
    "3231": {"close": 112.5, "atr_14": 4.2, "ma20": 118.0, "avg_vol_5d_lots": 46000.0},
    "2603": {"close": 218.0, "atr_14": 5.6, "ma20": 214.0, "avg_vol_5d_lots": 19400.0},
}

FEATURE_KEYS: tuple[str, ...] = (
    "vol_surge_ratio",
    "est_vol_ratio",
    "vwap_dev_pct",
    "price_velocity_pct",
    "rebound_from_low_pct",
    "pullback_from_high_pct",
    "orderbook_imbalance",
)

FEATURE_LABELS: dict[str, str] = {
    "vol_surge_ratio": "5秒爆量倍數",
    "est_vol_ratio": "預估量比",
    "vwap_dev_pct": "VWAP偏離%",
    "price_velocity_pct": "3盤斜率%",
    "rebound_from_low_pct": "距低反彈%",
    "pullback_from_high_pct": "距高回檔%",
    "orderbook_imbalance": "五檔買賣失衡",
}

FEATURE_WEIGHTS: dict[str, float] = {
    "vol_surge_ratio": 1.3,
    "est_vol_ratio": 0.9,
    "vwap_dev_pct": 1.35,
    "price_velocity_pct": 1.45,
    "rebound_from_low_pct": 1.0,
    "pullback_from_high_pct": 1.0,
    "orderbook_imbalance": 1.35,
}

# 內建當沖轉折量化先驗分佈（當個股歷史樣本不足時做貝氏平滑融合）
PRIOR_CENTROIDS: dict[str, dict[str, tuple[float, float]]] = {
    "UP_TURN": {
        "vol_surge_ratio": (2.25, 0.70),
        "est_vol_ratio": (1.55, 0.50),
        "vwap_dev_pct": (0.35, 0.38),
        "price_velocity_pct": (0.42, 0.26),
        "rebound_from_low_pct": (0.85, 0.60),
        "pullback_from_high_pct": (-1.10, 0.75),
        "orderbook_imbalance": (0.38, 0.22),
    },
    "DOWN_TURN": {
        "vol_surge_ratio": (2.15, 0.70),
        "est_vol_ratio": (1.50, 0.50),
        "vwap_dev_pct": (-0.35, 0.38),
        "price_velocity_pct": (-0.42, 0.26),
        "rebound_from_low_pct": (1.10, 0.75),
        "pullback_from_high_pct": (-0.85, 0.60),
        "orderbook_imbalance": (-0.38, 0.22),
    },
}

CACHE_TTL_SEC = 5.0
SIM_CACHE_TTL_SEC = 1.5
AUTO_RECORD_COOLDOWN_SEC = 180.0
TURNING_POINTS_COLL = "hud_turning_points"

_RING_BUFFERS: dict[str, deque[dict[str, Any]]] = {}
_SHARED_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_SIM_TICK_COUNTER: dict[str, int] = {}
_AUTO_COOLDOWN: dict[str, float] = {}


def clear_hud_runtime_state() -> None:
    """清除記憶體快取與環狀緩衝（供單元測試隔離使用）。"""
    _RING_BUFFERS.clear()
    _SHARED_CACHE.clear()
    _SIM_TICK_COUNTER.clear()
    _AUTO_COOLDOWN.clear()


# ───────────────────────── 純函式工具 ─────────────────────────

def taipei_now() -> datetime:
    return datetime.now(TAIPEI_TZ)


def is_tw_market_open(now: Optional[datetime] = None) -> bool:
    """判斷台北時間是否位於台股盤中（週一～週五 09:00–13:35）。"""
    dt = now.astimezone(TAIPEI_TZ) if now is not None else taipei_now()
    if dt.weekday() >= 5:
        return False
    hhmm = dt.hour * 60 + dt.minute
    return (9 * 60) <= hhmm <= (13 * 60 + 35)


def elapsed_trading_minutes(now: Optional[datetime] = None) -> float:
    """開盤已過分鐘數，限制於 [5.0, 270.0]；盤後回傳 270.0。"""
    dt = now.astimezone(TAIPEI_TZ) if now is not None else taipei_now()
    if not is_tw_market_open(dt):
        return 270.0
    mins = (dt.hour * 60 + dt.minute) - (9 * 60) + (dt.second / 60.0)
    return max(5.0, min(270.0, float(mins)))


def _to_float(val: Any) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return None
    s = str(val).strip().replace(",", "")
    if not s or s in ("-", "--", "N/A", "null", "None"):
        return None
    try:
        f = float(s)
        return None if (math.isnan(f) or math.isinf(f)) else f
    except (TypeError, ValueError):
        return None


def _first_valid_pipe(raw: Any) -> Optional[float]:
    if not raw:
        return None
    for part in str(raw).split("_"):
        v = _to_float(part)
        if v is not None and v > 0:
            return v
    return None


def parse_orderbook_imbalance(g_str: Any, f_str: Any) -> tuple[float, int, int]:
    """解析證交所 MIS 五檔委買(g)／委賣(f)量，回傳 (imbalance -1..1, bid_sum, ask_sum)。"""
    def _sum_levels(raw: Any) -> int:
        if not raw:
            return 0
        total = 0
        for part in str(raw).split("_")[:5]:
            v = _to_float(part)
            if v is not None and v > 0:
                total += int(round(v))
        return total

    bid_sum = _sum_levels(g_str)
    ask_sum = _sum_levels(f_str)
    denom = bid_sum + ask_sum
    if denom <= 0:
        return 0.0, 0, 0
    imb = max(-1.0, min(1.0, (bid_sum - ask_sum) / denom))
    return round(imb, 4), bid_sum, ask_sum


def parse_mis_msg_array(msg_array: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """解析證交所／櫃買 MIS `msgArray` 回應。"""
    out: dict[str, dict[str, Any]] = {}
    for row in msg_array or []:
        if not isinstance(row, dict):
            continue
        sym = normalize_symbol(str(row.get("c") or ""))
        if not sym:
            continue

        prev_close = _to_float(row.get("y"))
        price = _to_float(row.get("z"))
        if price is None or price <= 0:
            price = _first_valid_pipe(row.get("b")) or _first_valid_pipe(row.get("a")) or prev_close
        if price is None or price <= 0:
            continue

        open_p = _to_float(row.get("o")) or price
        high_p = _to_float(row.get("h")) or max(price, open_p)
        low_p = _to_float(row.get("l")) or min(price, open_p)
        tv = _to_float(row.get("tv")) or 0.0
        vol = _to_float(row.get("v")) or 0.0
        imb, bid_sum, ask_sum = parse_orderbook_imbalance(row.get("g"), row.get("f"))

        if prev_close and prev_close > 0:
            chg = round(price - prev_close, 2)
            chg_pct = round((chg / prev_close) * 100.0, 2)
        else:
            prev_close = open_p
            chg = round(price - open_p, 2)
            chg_pct = round((chg / open_p) * 100.0, 2) if open_p > 0 else 0.0

        candidate = {
            "symbol": sym,
            "name": str(row.get("n") or "").strip() or _BUILTIN_NAMES.get(sym, sym),
            "price": round(float(price), 2),
            "prev_close": round(float(prev_close), 2) if prev_close else round(float(price), 2),
            "open": round(float(open_p), 2),
            "high": round(float(high_p), 2),
            "low": round(float(low_p), 2),
            "change": chg,
            "change_pct": chg_pct,
            "tv": int(max(0, round(tv))),
            "volume_lots": int(max(0, round(vol))),
            "bid_vol": bid_sum,
            "ask_vol": ask_sum,
            "orderbook_imbalance": imb,
            "quote_time": str(row.get("t") or "").strip(),
            "source": "LIVE_MIS",
        }
        existing = out.get(sym)
        if existing is None or (candidate["volume_lots"] > existing["volume_lots"]):
            out[sym] = candidate
    return out


def parse_cnyes_tw_quotes(payload: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """解析鉅亨網台股即時報價 API 回應（作為 MIS 失敗備援）。"""
    out: dict[str, dict[str, Any]] = {}
    if not isinstance(payload, dict) or payload.get("statusCode") != 200:
        return out
    for item in payload.get("data") or []:
        if not isinstance(item, dict):
            continue
        raw_code = str(item.get("0") or "").strip()
        parts = raw_code.split(":")
        if len(parts) < 2:
            continue
        sym = normalize_symbol(parts[1])
        if not sym:
            continue
        price = _to_float(item.get("6"))
        prev_close = _to_float(item.get("21"))
        if price is None or price <= 0:
            price = prev_close
        if price is None or price <= 0:
            continue
        open_p = _to_float(item.get("19")) or price
        high_p = _to_float(item.get("12")) or max(price, open_p)
        low_p = _to_float(item.get("13")) or min(price, open_p)
        vol_raw = _to_float(item.get("800001")) or _to_float(item.get("15")) or 0.0
        pct = _to_float(item.get("56"))
        if pct is None and prev_close and prev_close > 0:
            pct = ((price - prev_close) / prev_close) * 100.0
        chg = round(price - (prev_close or open_p), 2)
        out[sym] = {
            "symbol": sym,
            "name": str(item.get("200009") or "").strip() or _BUILTIN_NAMES.get(sym, sym),
            "price": round(float(price), 2),
            "prev_close": round(float(prev_close or open_p), 2),
            "open": round(float(open_p), 2),
            "high": round(float(high_p), 2),
            "low": round(float(low_p), 2),
            "change": chg,
            "change_pct": round(float(pct or 0.0), 2),
            "tv": 0,
            "volume_lots": int(max(0, round(vol_raw))),
            "bid_vol": 0,
            "ask_vol": 0,
            "orderbook_imbalance": 0.0,
            "quote_time": "",
            "source": "LIVE_CNYES",
        }
    return out


def compute_db_daily_stats(bars: list[dict[str, Any]]) -> dict[str, Any]:
    """從 `md_price` 日 K 計算 ATR(14)、MA20、5日均量(張)與最新收盤。"""
    if not bars:
        return {}
    ordered = sorted(bars, key=lambda r: str(r.get("date") or ""))
    closes = [float(b["close"]) for b in ordered if _to_float(b.get("close"))]
    highs = [float(b.get("high") or b["close"]) for b in ordered if _to_float(b.get("close"))]
    lows = [float(b.get("low") or b["close"]) for b in ordered if _to_float(b.get("close"))]
    opens = [float(b.get("open") or b["close"]) for b in ordered if _to_float(b.get("close"))]
    vols = [max(0.0, float(b.get("volume") or 0.0)) for b in ordered if _to_float(b.get("close"))]
    if not closes:
        return {}

    trs: list[float] = []
    for i in range(len(closes)):
        hi, lo = highs[i], lows[i]
        if i == 0:
            trs.append(max(0.0, hi - lo))
        else:
            pc = closes[i - 1]
            trs.append(max(hi - lo, abs(hi - pc), abs(lo - pc)))
    atr_window = trs[-14:] if len(trs) >= 14 else trs
    atr_14 = sum(atr_window) / max(1, len(atr_window))
    if atr_14 <= 0:
        atr_14 = closes[-1] * 0.025

    ma20_window = closes[-20:] if len(closes) >= 20 else closes
    ma20 = sum(ma20_window) / max(1, len(ma20_window))

    # md_price 儲存股數（shares），除以 1000 換算成張（lots）
    vol_lots = [v / 1000.0 if v > 50_000 else v for v in vols[-5:]]
    avg_vol_5d_lots = sum(vol_lots) / max(1, len(vol_lots)) if vol_lots else 5000.0

    last_bar = ordered[-1]
    prev_bar = ordered[-2] if len(ordered) >= 2 else last_bar
    last_close = closes[-1]
    prev_close = closes[-2] if len(closes) >= 2 else opens[-1]
    last_vol_raw = vols[-1]
    last_vol_lots = int(round(last_vol_raw / 1000.0)) if last_vol_raw > 50_000 else int(round(last_vol_raw))

    return {
        "as_of": str(last_bar.get("date") or "")[:10],
        "close": round(last_close, 2),
        "prev_close": round(prev_close, 2),
        "open": round(opens[-1], 2),
        "high": round(highs[-1], 2),
        "low": round(lows[-1], 2),
        "volume_lots": max(1, last_vol_lots),
        "atr_14": round(atr_14, 2),
        "ma20": round(ma20, 2),
        "avg_vol_5d_lots": round(max(100.0, avg_vol_5d_lots), 1),
    }


def _build_six_gates_and_verdict(
    price: float,
    ma20_bias_pct: float,
    est_vol_ratio: float,
    vol_surge_ratio: float,
    stop_2atr_dist_pct: float,
    vwap_dev_pct: float,
    orderbook_imbalance: float,
) -> tuple[list[dict[str, Any]], int, str, str]:
    """依即時量價與 2×ATR 計算 6 道風控閘門、總分(0–100)與 BUY/WATCH/BLOCKED 判定。"""
    g1_ok = ma20_bias_pct >= -2.0 and vwap_dev_pct >= -0.8
    g2_ok = est_vol_ratio >= 0.9 or vol_surge_ratio >= 1.3
    g3_ok = 0.0 < stop_2atr_dist_pct <= 9.0
    g4_ok = stop_2atr_dist_pct > 0
    g5_ok = orderbook_imbalance >= -0.15
    g6_ok = abs(ma20_bias_pct) <= 12.0 and vwap_dev_pct <= 4.5

    gates = [
        {
            "id": "gate-1",
            "code": "GATE 01",
            "name": "均線與均價位階",
            "metric": f"月乖離 {ma20_bias_pct:+.2f}%",
            "status": "PASS" if g1_ok else "WARN",
            "passed": g1_ok,
            "color": "#38BDF8",
        },
        {
            "id": "gate-2",
            "code": "GATE 02",
            "name": "量價動能推進",
            "metric": f"量比 {est_vol_ratio:.2f}× · 爆量 {vol_surge_ratio:.2f}×",
            "status": "PASS" if g2_ok else "WARN",
            "passed": g2_ok,
            "color": "#60A5FA",
        },
        {
            "id": "gate-3",
            "code": "GATE 03",
            "name": "2×ATR 波動停損",
            "metric": f"停損距 -{stop_2atr_dist_pct:.2f}%",
            "status": "LOCKED" if g3_ok else "BLOCK",
            "passed": g3_ok,
            "color": "#34D399",
        },
        {
            "id": "gate-4",
            "code": "GATE 04",
            "name": "單筆風險控管",
            "metric": "紀律上限 ≤1.5%",
            "status": "PASS" if g4_ok else "WARN",
            "passed": g4_ok,
            "color": "#2DD4BF",
        },
        {
            "id": "gate-5",
            "code": "GATE 05",
            "name": "五檔買賣失衡",
            "metric": f"失衡 {orderbook_imbalance:+.2f}",
            "status": "PASS" if g5_ok else "WARN",
            "passed": g5_ok,
            "color": "#818CF8",
        },
        {
            "id": "gate-6",
            "code": "GATE 06",
            "name": "追高乖離防護",
            "metric": f"VWAP {vwap_dev_pct:+.2f}%",
            "status": "PASS" if g6_ok else "BLOCK",
            "passed": g6_ok,
            "color": "#F59E0B",
        },
    ]

    passed_count = sum(1 for g in gates if g["passed"])
    score = int(round(32 + passed_count * 10.5 + min(8.0, max(-6.0, vwap_dev_pct * 2.0 + orderbook_imbalance * 6.0))))
    score = max(15, min(98, score))

    if not g6_ok or ma20_bias_pct < -8.0 or stop_2atr_dist_pct > 11.0:
        verdict = "BLOCKED"
        reason = "短線乖離或波動停損超標 · 風控閘門強制攔截追價"
    elif passed_count >= 5 and score >= 78:
        verdict = "BUY"
        reason = f"{passed_count}/6 風控閘門通過 · 站穩均價與量能配合 · 鎖定 2×ATR 停損"
    else:
        verdict = "WATCH"
        reason = f"{passed_count}/6 閘門成立 · 等待爆量與轉折訊號共振確認"

    return gates, score, verdict, reason


def record_tick_and_compute_features(
    symbol: str,
    quote: dict[str, Any],
    db_stats: dict[str, Any],
    now_ts: float,
    elapsed_min: float,
    namespace: str = "live",
) -> dict[str, Any]:
    """將即時報價寫入該股 5 秒環狀緩衝（上限 360 筆），計算全部 7 維特徵與 6 閘門。"""
    buf_key = f"{namespace}:{symbol}"
    buf = _RING_BUFFERS.get(buf_key)
    if buf is None:
        buf = deque(maxlen=360)
        _RING_BUFFERS[buf_key] = buf

    price = float(quote["price"])
    open_p = float(quote.get("open") or price)
    day_high = max(float(quote.get("high") or price), price)
    day_low = min(float(quote.get("low") or price), price)
    cum_vol = max(0, int(quote.get("volume_lots") or 0))
    imb = float(quote.get("orderbook_imbalance") or 0.0)
    tv = max(0, int(quote.get("tv") or 0))

    if buf:
        prev_entry = buf[-1]
        raw_delta = cum_vol - int(prev_entry["cum_vol"])
        delta_vol = max(0, raw_delta) if raw_delta >= 0 else tv
        if delta_vol == 0 and tv > 0:
            delta_vol = tv
        day_high = max(day_high, float(prev_entry["day_high"]))
        day_low = min(day_low, float(prev_entry["day_low"]))
    else:
        delta_vol = tv if tv > 0 else max(1, int(round(cum_vol * 0.015)))

    # 計算 5 秒爆量倍數（相對近 10 盤均量）
    recent_deltas = [float(x["delta_vol"]) for x in list(buf)[-10:] if x["delta_vol"] > 0]
    if len(recent_deltas) >= 2:
        avg_10_delta = sum(recent_deltas) / len(recent_deltas)
        vol_surge_ratio = round(delta_vol / max(1.0, avg_10_delta), 2)
    else:
        vol_surge_ratio = round(1.0 + min(2.0, tv / max(50.0, cum_vol * 0.02)), 2) if tv > 0 else 1.0

    # 預估全日量比 = (cum_vol * 270 / elapsed_min) / avg_vol_5d_lots
    avg_vol_5d_lots = float(db_stats.get("avg_vol_5d_lots") or 5000.0)
    projected_vol = float(cum_vol) * (270.0 / max(5.0, float(elapsed_min)))
    est_vol_ratio = round(projected_vol / max(100.0, avg_vol_5d_lots), 2)

    # 累積日內預估均價線 VWAP（首筆以高低開收加權估算基底）
    if buf:
        prev_pv = float(buf[-1]["cum_pv"])
        prev_vwap_v = float(buf[-1]["cum_vwap_vol"])
        weight_v = max(1.0, float(delta_vol))
        cum_pv = prev_pv + price * weight_v
        cum_vwap_vol = prev_vwap_v + weight_v
    else:
        anchor_vwap = (open_p + day_high + day_low + price) / 4.0
        seed_v = max(10.0, float(cum_vol) if cum_vol > 0 else 100.0)
        cum_pv = anchor_vwap * seed_v
        cum_vwap_vol = seed_v

    vwap_est = round(cum_pv / max(1.0, cum_vwap_vol), 2)
    vwap_dev_pct = round(((price - vwap_est) / vwap_est) * 100.0, 2) if vwap_est > 0 else 0.0

    # 近 3 盤價格斜率 %
    if len(buf) >= 3:
        p3 = float(buf[-3]["price"])
        price_velocity_pct = round(((price - p3) / p3) * 100.0, 3) if p3 > 0 else 0.0
    elif len(buf) >= 1:
        p1 = float(buf[0]["price"])
        price_velocity_pct = round(((price - p1) / p1) * 100.0, 3) if p1 > 0 else 0.0
    else:
        prev_c = float(quote.get("prev_close") or price)
        price_velocity_pct = round(((price - prev_c) / prev_c) * 100.0 * 0.25, 3) if prev_c > 0 else 0.0

    rebound_from_low_pct = round(((price - day_low) / day_low) * 100.0, 2) if day_low > 0 else 0.0
    pullback_from_high_pct = round(((price - day_high) / day_high) * 100.0, 2) if day_high > 0 else 0.0

    atr_14 = float(db_stats.get("atr_14") or round(price * 0.025, 2))
    ma20 = float(db_stats.get("ma20") or price)
    ma20_bias_pct = round(((price - ma20) / ma20) * 100.0, 2) if ma20 > 0 else 0.0
    stop_2atr_price = round(max(0.01, price - 2.0 * atr_14), 2)
    stop_2atr_dist_pct = round(((2.0 * atr_14) / price) * 100.0, 2) if price > 0 else 5.0

    dt_label = quote.get("quote_time") or datetime.fromtimestamp(now_ts, TAIPEI_TZ).strftime("%H:%M:%S")
    tick_entry = {
        "ts": now_ts,
        "t": dt_label,
        "price": round(price, 2),
        "vwap": vwap_est,
        "cum_vol": cum_vol,
        "delta_vol": int(delta_vol),
        "day_high": day_high,
        "day_low": day_low,
        "cum_pv": cum_pv,
        "cum_vwap_vol": cum_vwap_vol,
        "vol_surge_ratio": vol_surge_ratio,
        "price_velocity_pct": price_velocity_pct,
    }
    # 避免相同時間點重複推入造成緩衝全是同價
    if not buf or (now_ts - float(buf[-1]["ts"])) >= 0.8 or buf[-1]["price"] != tick_entry["price"] or buf[-1]["cum_vol"] != cum_vol:
        buf.append(tick_entry)

    features = {
        "vol_surge_ratio": vol_surge_ratio,
        "est_vol_ratio": est_vol_ratio,
        "vwap_dev_pct": vwap_dev_pct,
        "price_velocity_pct": price_velocity_pct,
        "rebound_from_low_pct": rebound_from_low_pct,
        "pullback_from_high_pct": pullback_from_high_pct,
        "orderbook_imbalance": round(imb, 4),
    }

    gates, score, verdict, verdict_reason = _build_six_gates_and_verdict(
        price=price,
        ma20_bias_pct=ma20_bias_pct,
        est_vol_ratio=est_vol_ratio,
        vol_surge_ratio=vol_surge_ratio,
        stop_2atr_dist_pct=stop_2atr_dist_pct,
        vwap_dev_pct=vwap_dev_pct,
        orderbook_imbalance=imb,
    )

    series = [
        {"t": x["t"], "price": x["price"], "vwap": x["vwap"], "delta_vol": x["delta_vol"]}
        for x in list(buf)[-60:]
    ]

    return {
        "delta_vol": int(delta_vol),
        "vol_surge_ratio": vol_surge_ratio,
        "est_vol_ratio": est_vol_ratio,
        "vwap_est": vwap_est,
        "vwap_dev_pct": vwap_dev_pct,
        "price_velocity_pct": price_velocity_pct,
        "rebound_from_low_pct": rebound_from_low_pct,
        "pullback_from_high_pct": pullback_from_high_pct,
        "orderbook_imbalance": round(imb, 4),
        "atr_14": round(atr_14, 2),
        "ma20": round(ma20, 2),
        "ma20_bias_pct": ma20_bias_pct,
        "avg_vol_5d_lots": round(avg_vol_5d_lots, 1),
        "stop_2atr_price": stop_2atr_price,
        "stop_2atr_dist_pct": stop_2atr_dist_pct,
        "features": features,
        "gates": gates,
        "score": score,
        "verdict": verdict,
        "verdict_reason": verdict_reason,
        "intraday_series": series,
    }


# ───────────────────────── 轉折點特徵歸納與相似度計算 ─────────────────────────

def _sample_stats(samples: list[dict[str, Any]], direction: str) -> dict[str, tuple[float, float]]:
    """將歷史樣本與內建先驗平滑融合，回傳各特徵 (mean, scale)。"""
    prior = PRIOR_CENTROIDS[direction]
    valid = [s.get("features") or {} for s in (samples or []) if isinstance(s.get("features"), dict)]
    out: dict[str, tuple[float, float]] = {}
    for k in FEATURE_KEYS:
        p_mu, p_sd = prior[k]
        vals = [float(f[k]) for f in valid if _to_float(f.get(k)) is not None]
        if len(vals) >= 2:
            s_mu = sum(vals) / len(vals)
            var = sum((v - s_mu) ** 2 for v in vals) / len(vals)
            s_sd = max(p_sd * 0.45, math.sqrt(var))
            w = min(0.80, 0.45 + 0.10 * len(vals))
            mu = w * s_mu + (1.0 - w) * p_mu
            sd = w * s_sd + (1.0 - w) * p_sd
            out[k] = (round(mu, 4), round(max(0.15, sd), 4))
        elif len(vals) == 1:
            mu = 0.40 * vals[0] + 0.60 * p_mu
            out[k] = (round(mu, 4), round(p_sd, 4))
        else:
            out[k] = (p_mu, p_sd)
    return out


def _format_feature_reason(key: str, val: float) -> str:
    if key == "vol_surge_ratio":
        return f"5秒爆量 {val:.2f}×"
    if key == "est_vol_ratio":
        return f"預估量比 {val:.2f}×"
    if key == "vwap_dev_pct":
        tag = "站回 VWAP" if val >= 0 else "跌破 VWAP"
        return f"{tag} {val:+.2f}%"
    if key == "price_velocity_pct":
        tag = "動能轉強" if val >= 0 else "動能轉弱"
        return f"{tag} {val:+.2f}%"
    if key == "rebound_from_low_pct":
        return f"距低反彈 +{val:.2f}%"
    if key == "pullback_from_high_pct":
        return f"距高回檔 {val:.2f}%"
    if key == "orderbook_imbalance":
        tag = "五檔買盤失衡" if val >= 0 else "五檔賣壓失衡"
        return f"{tag} {val:+.2f}"
    return f"{FEATURE_LABELS.get(key, key)} {val}"


def _direction_similarity(
    features: dict[str, float],
    centroid: dict[str, tuple[float, float]],
    direction: str,
) -> tuple[int, list[str]]:
    weighted_sum = 0.0
    total_w = 0.0
    contribs: list[tuple[float, str, float]] = []

    for k in FEATURE_KEYS:
        val = float(features.get(k, 0.0))
        mu, sd = centroid[k]
        w = FEATURE_WEIGHTS[k]
        z = (val - mu) / max(0.15, sd)
        dim_sim = math.exp(-0.5 * min(9.0, z * z))
        weighted_sum += w * dim_sim
        total_w += w
        contribs.append((dim_sim * w, k, val))

    raw_pct = (weighted_sum / max(1e-6, total_w)) * 100.0

    # 方向一致性保護：避免暴跌時誤觸發向上預警、或急拉時誤觸發向下預警
    vel = float(features.get("price_velocity_pct", 0.0))
    imb = float(features.get("orderbook_imbalance", 0.0))
    vwap_dev = float(features.get("vwap_dev_pct", 0.0))

    if direction == "UP_TURN":
        if vel < -0.15 and imb < -0.1:
            raw_pct *= 0.60
        elif vel > 0.15 and (imb > 0.1 or vwap_dev > 0):
            raw_pct = min(98.0, raw_pct * 1.02)
    else:
        if vel > 0.15 and imb > 0.1:
            raw_pct *= 0.60
        elif vel < -0.15 and (imb < -0.1 or vwap_dev < 0):
            raw_pct = min(98.0, raw_pct * 1.02)

    score = int(max(0, min(99, round(raw_pct))))
    contribs.sort(key=lambda x: x[0], reverse=True)
    reasons = [_format_feature_reason(k, v) for _, k, v in contribs[:3]]
    return score, reasons


def compute_turning_similarity(
    features: dict[str, float],
    symbol_up_samples: list[dict[str, Any]],
    symbol_down_samples: list[dict[str, Any]],
    all_up_samples: Optional[list[dict[str, Any]]] = None,
    all_down_samples: Optional[list[dict[str, Any]]] = None,
    threshold: int = 75,
) -> dict[str, Any]:
    """計算個股當下特徵與向上／向下轉折模型的相似度與 Pre-Alert 狀態。"""
    use_up = symbol_up_samples if len(symbol_up_samples) >= 2 else (symbol_up_samples + (all_up_samples or []))
    use_down = symbol_down_samples if len(symbol_down_samples) >= 2 else (symbol_down_samples + (all_down_samples or []))

    up_centroid = _sample_stats(use_up, "UP_TURN")
    down_centroid = _sample_stats(use_down, "DOWN_TURN")

    up_sim, up_reasons = _direction_similarity(features, up_centroid, "UP_TURN")
    down_sim, down_reasons = _direction_similarity(features, down_centroid, "DOWN_TURN")

    th = max(50, min(99, int(threshold)))
    pre_alert: Optional[str] = None
    pre_alert_label: Optional[str] = None
    active_reasons: list[str] = []

    if up_sim >= th and up_sim >= down_sim:
        pre_alert = "UP_PRE_ALERT"
        pre_alert_label = "▲ 潛在當沖買點（向上轉折預警）"
        active_reasons = up_reasons
    elif down_sim >= th:
        pre_alert = "DOWN_PRE_ALERT"
        pre_alert_label = "▼ 潛在當沖賣點（向下轉折預警）"
        active_reasons = down_reasons

    model_mode = "symbol_specific" if (len(symbol_up_samples) >= 2 or len(symbol_down_samples) >= 2) else (
        "watchlist_blended" if (use_up or use_down) else "quant_prior"
    )

    return {
        "up_turn_similarity": up_sim,
        "down_turn_similarity": down_sim,
        "up_reasons": up_reasons,
        "down_reasons": down_reasons,
        "pre_alert": pre_alert,
        "pre_alert_label": pre_alert_label,
        "active_reasons": active_reasons,
        "model_mode": model_mode,
        "sample_counts": {"up": len(symbol_up_samples), "down": len(symbol_down_samples)},
    }


def detect_auto_reversal(series: list[dict[str, Any]], features: dict[str, float]) -> Optional[Literal["UP_TURN", "DOWN_TURN"]]:
    """當日內 5 秒序列出現明確 V 型反轉或倒 V 反轉時回傳自動歸檔方向。"""
    if len(series) < 5:
        return None
    prices = [float(p["price"]) for p in series[-6:]]
    recent_min = min(prices[:-1])
    recent_max = max(prices[:-1])
    last_p = prices[-1]
    prev_p = prices[-2]
    vol_surge = float(features.get("vol_surge_ratio", 1.0))
    vel = float(features.get("price_velocity_pct", 0.0))

    if recent_min > 0 and ((last_p - recent_min) / recent_min) * 100.0 >= 0.35 and last_p > prev_p and vel >= 0.25 and vol_surge >= 1.5:
        return "UP_TURN"
    if recent_max > 0 and ((recent_max - last_p) / recent_max) * 100.0 >= 0.35 and last_p < prev_p and vel <= -0.25 and vol_surge >= 1.5:
        return "DOWN_TURN"
    return None


# ───────────────────────── MongoDB CRUD：轉折點特徵庫 ─────────────────────────

async def _get_db_safe():
    try:
        from ..db.mongodb import get_mongodb
        db = await get_mongodb()
        return db
    except Exception as exc:
        logger.debug("hud_realtime MongoDB unavailable: %s", exc)
        return None


async def save_turning_point(
    symbol: str,
    direction: Literal["UP_TURN", "DOWN_TURN"],
    price: float,
    features: dict[str, Any],
    source: Literal["manual", "auto"] = "manual",
    note: str = "",
    db=None,
) -> dict[str, Any]:
    """將轉折點與完整 7 維量化特徵寫入 MongoDB `hud_turning_points`。"""
    sym = normalize_symbol(symbol)
    if not sym:
        raise ValueError("無效的股票代號")
    if direction not in ("UP_TURN", "DOWN_TURN"):
        raise ValueError("direction 必須為 UP_TURN 或 DOWN_TURN")

    clean_features = {k: round(float(features.get(k, 0.0)), 4) for k in FEATURE_KEYS}
    rec_id = f"tp_{uuid.uuid4().hex[:12]}"
    created_at = taipei_now().isoformat(timespec="seconds")
    doc = {
        "id": rec_id,
        "symbol": sym,
        "direction": direction,
        "source": source,
        "price": round(float(price), 2),
        "note": str(note or "").strip()[:160],
        "features": clean_features,
        "created_at": created_at,
    }

    mongo = db if db is not None else await _get_db_safe()
    if mongo is not None:
        await mongo[TURNING_POINTS_COLL].insert_one(dict(doc))
    _SHARED_CACHE.clear()
    return doc


async def list_turning_points(
    symbol: Optional[str] = None,
    limit: int = 50,
    db=None,
) -> list[dict[str, Any]]:
    """查詢轉折點特徵紀錄，依建立時間倒序。"""
    mongo = db if db is not None else await _get_db_safe()
    if mongo is None:
        return []
    query: dict[str, Any] = {}
    if symbol:
        sym = normalize_symbol(symbol)
        if sym:
            query["symbol"] = sym
    cursor = mongo[TURNING_POINTS_COLL].find(query, {"_id": 0}).sort("created_at", -1).limit(max(1, min(200, int(limit))))
    docs = await cursor.to_list(length=max(1, min(200, int(limit))))
    return docs


async def delete_turning_point(record_id: str, db=None) -> bool:
    """刪除指定轉折點紀錄。"""
    mongo = db if db is not None else await _get_db_safe()
    if mongo is None:
        return False
    res = await mongo[TURNING_POINTS_COLL].delete_one({"id": record_id})
    deleted = bool(getattr(res, "deleted_count", 0) > 0)
    if deleted:
        _SHARED_CACHE.clear()
    return deleted


async def get_turning_point_profile(symbol: Optional[str] = None, db=None) -> dict[str, Any]:
    """統計指定個股（或全觀察名單）向上 vs 向下轉折的歷史特徵均值對照卡。"""
    sym = normalize_symbol(symbol) if symbol else None
    all_records = await list_turning_points(symbol=None, limit=200, db=db)
    sym_records = [r for r in all_records if not sym or r.get("symbol") == sym]

    up_rows = [r for r in sym_records if r.get("direction") == "UP_TURN"]
    down_rows = [r for r in sym_records if r.get("direction") == "DOWN_TURN"]
    up_cent = _sample_stats(up_rows or [r for r in all_records if r.get("direction") == "UP_TURN"], "UP_TURN")
    down_cent = _sample_stats(down_rows or [r for r in all_records if r.get("direction") == "DOWN_TURN"], "DOWN_TURN")

    comparisons = []
    for k in FEATURE_KEYS:
        comparisons.append({
            "key": k,
            "label": FEATURE_LABELS[k],
            "up_mean": round(up_cent[k][0], 2),
            "up_std": round(up_cent[k][1], 2),
            "down_mean": round(down_cent[k][0], 2),
            "down_std": round(down_cent[k][1], 2),
        })

    return {
        "symbol": sym or "WATCHLIST",
        "up_count": len(up_rows),
        "down_count": len(down_rows),
        "comparisons": comparisons,
        "sample_source": "symbol_history" if (len(up_rows) + len(down_rows)) >= 2 else "prior_blended",
    }


# ───────────────────────── 資料抓取值與模擬引擎 ─────────────────────────

def _clean_symbol_list(raw_symbols: Optional[str | list[str]]) -> list[str]:
    if not raw_symbols:
        return []
    parts = raw_symbols.split(",") if isinstance(raw_symbols, str) else list(raw_symbols)
    out: list[str] = []
    for p in parts:
        s = normalize_symbol(str(p).strip())
        if s and is_tw_symbol(s) and s not in out:
            out.append(s)
        if len(out) >= 24:
            break
    return out


async def resolve_hud_symbols(raw_symbols: Optional[str | list[str]] = None, db=None) -> list[str]:
    """解析觀察名單標的：前端傳入 > MongoDB watchlist / stock_store_whitelist > AI訊號 / 預設池。"""
    explicit = _clean_symbol_list(raw_symbols)
    if explicit:
        return explicit

    mongo = db if db is not None else await _get_db_safe()
    pool: list[str] = []
    if mongo is not None:
        try:
            wl_docs = await mongo.watchlist.find({}, {"symbol": 1, "_id": 0}).limit(24).to_list(length=24)
            for doc in wl_docs:
                s = normalize_symbol(str(doc.get("symbol") or ""))
                if s and is_tw_symbol(s) and s not in pool:
                    pool.append(s)
        except Exception:
            pass
        if not pool:
            try:
                wl = await stock_store.get_whitelist(db=mongo)
                for s in wl.get("symbols") or []:
                    su = normalize_symbol(s)
                    if su and is_tw_symbol(su) and su not in pool:
                        pool.append(su)
            except Exception:
                pass
        if not pool:
            try:
                stored = await mongo.md_price.distinct("symbol")
                for s in sorted(stored):
                    su = normalize_symbol(str(s))
                    if su and is_tw_symbol(su) and su not in pool:
                        pool.append(su)
                    if len(pool) >= 8:
                        break
            except Exception:
                pass

    return pool[:16] if pool else list(DEFAULT_WATCH_SYMBOLS)


async def _load_db_stats_batch(symbols: list[str], db=None) -> tuple[dict[str, dict[str, Any]], dict[str, str]]:
    """從本地 MongoDB `md_price` 與快取的 `stock_info` 讀取日線統計與中文名稱（0 消耗 FinMind）。"""
    stats_map: dict[str, dict[str, Any]] = {}
    name_map: dict[str, str] = dict(_BUILTIN_NAMES)

    mongo = db if db is not None else await _get_db_safe()
    if mongo is not None:
        try:
            # 讀取已快取的 stock_info（只讀 DB cache，不打 FinMind API）
            info_doc = await mongo.cache.find_one({"key": "finmind:stock_info:v1"})
            if not info_doc:
                info_doc = await mongo.cache.find_one({"key": "finmind:stock_info:stale:v1"})
            if info_doc and info_doc.get("data"):
                raw_info = info_doc["data"]
                if isinstance(raw_info, str):
                    import json
                    raw_info = json.loads(raw_info)
                if isinstance(raw_info, list):
                    for row in raw_info:
                        sid = str(row.get("stock_id") or "").strip()
                        sname = str(row.get("stock_name") or "").strip()
                        if sid and sname:
                            name_map[sid] = sname
        except Exception:
            pass

        try:
            docs = await mongo.md_price.find(
                {"symbol": {"$in": symbols}},
                {"_id": 0, "symbol": 1, "date": 1, "open": 1, "high": 1, "low": 1, "close": 1, "volume": 1},
            ).sort("date", -1).limit(len(symbols) * 35).to_list(length=len(symbols) * 35)
            grouped: dict[str, list[dict[str, Any]]] = {}
            for d in docs:
                grouped.setdefault(str(d.get("symbol") or ""), []).append(d)
            for sym, rows in grouped.items():
                computed = compute_db_daily_stats(rows)
                if computed:
                    stats_map[sym] = computed
        except Exception as exc:
            logger.debug("hud_realtime md_price read skipped: %s", exc)

    for sym in symbols:
        if sym not in stats_map:
            ref = _BUILTIN_REF_QUOTES.get(sym) or {"close": 100.0, "atr_14": 2.5, "ma20": 98.5, "avg_vol_5d_lots": 5000.0}
            c = ref["close"]
            stats_map[sym] = {
                "as_of": taipei_now().date().isoformat(),
                "close": c,
                "prev_close": round(c * 0.992, 2),
                "open": round(c * 0.995, 2),
                "high": round(c * 1.012, 2),
                "low": round(c * 0.988, 2),
                "volume_lots": int(ref["avg_vol_5d_lots"]),
                "atr_14": ref["atr_14"],
                "ma20": ref["ma20"],
                "avg_vol_5d_lots": ref["avg_vol_5d_lots"],
            }
    return stats_map, name_map


async def _fetch_mis_batch(symbols: list[str]) -> dict[str, dict[str, Any]]:
    if not symbols:
        return {}
    channels: list[str] = []
    for s in symbols:
        channels.append(f"tse_{s}.tw")
        channels.append(f"otc_{s}.tw")
    ex_ch = "|".join(channels)
    try:
        async with httpx.AsyncClient(timeout=4.5, verify=False, headers=_HEADERS) as client:
            resp = await client.get(TWSE_MIS_URL, params={"ex_ch": ex_ch, "json": "1", "delay": "0"})
            if resp.status_code == 200:
                payload = resp.json()
                return parse_mis_msg_array(payload.get("msgArray") or [])
    except Exception as exc:
        logger.debug("TWSE MIS batch fetch skipped: %s", exc)
    return {}


async def _fetch_cnyes_tw_batch(symbols: list[str]) -> dict[str, dict[str, Any]]:
    if not symbols:
        return {}
    codes = [f"TWS:{s}:STOCK" for s in symbols]
    try:
        async with httpx.AsyncClient(timeout=4.5, verify=False, headers=_HEADERS) as client:
            resp = await client.get(f"{CNYES_QUOTE_URL}/{','.join(codes)}")
            if resp.status_code == 200:
                return parse_cnyes_tw_quotes(resp.json())
    except Exception as exc:
        logger.debug("CNYES TW batch fetch skipped: %s", exc)
    return {}


def _generate_simulated_quotes(
    symbols: list[str],
    stats_map: dict[str, dict[str, Any]],
    name_map: dict[str, str],
) -> dict[str, dict[str, Any]]:
    """非開盤時段提供盤中跳價、爆量與向上／向下轉折觸發演練。"""
    key = ",".join(symbols)
    tick = _SIM_TICK_COUNTER.get(key, 0) + 1
    _SIM_TICK_COUNTER[key] = tick
    now_str = taipei_now().strftime("%H:%M:%S")
    out: dict[str, dict[str, Any]] = {}

    for idx, sym in enumerate(symbols):
        st = stats_map[sym]
        base = float(st["close"])
        prev_c = float(st.get("prev_close") or base)
        avg_v = float(st.get("avg_vol_5d_lots") or 5000.0)

        # 第 0 檔持續展現向上轉折買點（放量 + 正斜率 + 站穩 VWAP + 買盤失衡）
        # 最後 1 檔（且 >=2 檔時）展現向下轉折賣點（放量下殺 + 跌破 VWAP + 賣壓失衡）
        phase = tick * 0.55 + idx * 0.9
        if idx == 0:
            wave = 0.002 + min(0.015, tick * 0.0032) + 0.0012 * abs(math.sin(phase))
            imb = round(min(0.55, 0.36 + 0.10 * abs(math.sin(phase))), 3)
            tv = int(max(60, round(avg_v * (0.022 + 0.012 * (tick % 3 == 0)))))
            vol_mult = 1.48
        elif len(symbols) >= 2 and idx == len(symbols) - 1:
            wave = -0.002 - min(0.015, tick * 0.0032) - 0.0012 * abs(math.sin(phase))
            imb = round(max(-0.55, -0.36 - 0.10 * abs(math.sin(phase))), 3)
            tv = int(max(55, round(avg_v * (0.021 + 0.010 * (tick % 2 == 0)))))
            vol_mult = 1.45
        else:
            wave = 0.006 * math.sin(phase)
            imb = round(0.26 * math.sin(phase + 0.5), 3)
            tv = int(max(20, round(avg_v * (0.008 + 0.008 * abs(math.cos(phase))))))
            vol_mult = 1.05

        price = round(base * (1.0 + wave), 2)
        open_p = round(base * 0.999, 2)
        high_p = round(max(price, base * 1.011), 2)
        low_p = round(min(price, base * 0.989), 2)
        cum_vol = int(max(200, round(avg_v * vol_mult + tick * tv)))
        chg = round(price - prev_c, 2)
        chg_pct = round((chg / prev_c) * 100.0, 2) if prev_c > 0 else 0.0

        out[sym] = {
            "symbol": sym,
            "name": name_map.get(sym, sym),
            "price": price,
            "prev_close": round(prev_c, 2),
            "open": open_p,
            "high": high_p,
            "low": low_p,
            "change": chg,
            "change_pct": chg_pct,
            "tv": tv,
            "volume_lots": cum_vol,
            "bid_vol": int(max(10, round(500 * (1.0 + imb)))),
            "ask_vol": int(max(10, round(500 * (1.0 - imb)))),
            "orderbook_imbalance": imb,
            "quote_time": now_str,
            "source": "SIMULATED",
        }
    return out


# ───────────────────────── 核心查詢總成 ─────────────────────────

async def get_hud_realtime_snapshot(
    symbols: Optional[str | list[str]] = None,
    simulate: bool = False,
    threshold: int = 75,
    db=None,
) -> dict[str, Any]:
    """回傳 16:9 AI 戰情室 HUD 完整即時快照（含 5 秒共用快取與轉折預警）。"""
    sym_list = await resolve_hud_symbols(symbols, db=db)
    cache_key = f"hud:{','.join(sym_list)}:{int(bool(simulate))}:{int(threshold)}"
    ttl = SIM_CACHE_TTL_SEC if simulate else CACHE_TTL_SEC

    now_mono = time.monotonic()
    cached = _SHARED_CACHE.get(cache_key)
    if cached and (now_mono - cached[0]) < ttl:
        return cached[1]

    stats_map, name_map = await _load_db_stats_batch(sym_list, db=db)
    now_dt = taipei_now()
    market_open = is_tw_market_open(now_dt)
    elapsed_min = elapsed_trading_minutes(now_dt)

    quotes_map: dict[str, dict[str, Any]] = {}
    market_status = "CLOSED_DB"
    namespace = "live"

    if simulate:
        quotes_map = _generate_simulated_quotes(sym_list, stats_map, name_map)
        market_status = "SIMULATED"
        namespace = "sim"
    elif market_open:
        quotes_map = await _fetch_mis_batch(sym_list)
        if quotes_map:
            market_status = "LIVE_MIS"
        else:
            quotes_map = await _fetch_cnyes_tw_batch(sym_list)
            if quotes_map:
                market_status = "LIVE_CNYES"

    # 若盤中部分缺漏或休市，補上 DB 盤後最新日線資料
    for sym in sym_list:
        if sym not in quotes_map:
            st = stats_map[sym]
            c = float(st["close"])
            pc = float(st.get("prev_close") or c)
            chg = round(c - pc, 2)
            chg_pct = round((chg / pc) * 100.0, 2) if pc > 0 else 0.0
            quotes_map[sym] = {
                "symbol": sym,
                "name": name_map.get(sym, sym),
                "price": c,
                "prev_close": pc,
                "open": float(st.get("open") or c),
                "high": float(st.get("high") or c),
                "low": float(st.get("low") or c),
                "change": chg,
                "change_pct": chg_pct,
                "tv": 0,
                "volume_lots": int(st.get("volume_lots") or 1000),
                "bid_vol": 0,
                "ask_vol": 0,
                "orderbook_imbalance": 0.0,
                "quote_time": st.get("as_of") or now_dt.strftime("%Y-%m-%d"),
                "source": "CLOSED_DB",
            }
        elif not quotes_map[sym].get("name") or quotes_map[sym]["name"] == sym:
            quotes_map[sym]["name"] = name_map.get(sym, sym)

    # 讀取歷史轉折點紀錄計算相似度
    tp_records = await list_turning_points(symbol=None, limit=200, db=db)
    all_up = [r for r in tp_records if r.get("direction") == "UP_TURN"]
    all_down = [r for r in tp_records if r.get("direction") == "DOWN_TURN"]

    now_epoch = time.time()
    stocks_out: list[dict[str, Any]] = []
    alerts_out: list[dict[str, Any]] = []

    for sym in sym_list:
        q = quotes_map[sym]
        st = stats_map[sym]
        computed = record_tick_and_compute_features(
            symbol=sym,
            quote=q,
            db_stats=st,
            now_ts=now_epoch,
            elapsed_min=elapsed_min,
            namespace=namespace,
        )

        sym_up = [r for r in all_up if r.get("symbol") == sym]
        sym_down = [r for r in all_down if r.get("symbol") == sym]
        sim_res = compute_turning_similarity(
            features=computed["features"],
            symbol_up_samples=sym_up,
            symbol_down_samples=sym_down,
            all_up_samples=all_up,
            all_down_samples=all_down,
            threshold=threshold,
        )

        # 盤中明確反轉自動歸檔（不於純 CLOSED_DB 或無 DB 時誤存假資料）
        if market_status in ("LIVE_MIS", "LIVE_CNYES"):
            auto_dir = detect_auto_reversal(computed["intraday_series"], computed["features"])
            if auto_dir:
                cd_key = f"{sym}:{auto_dir}"
                last_auto = _AUTO_COOLDOWN.get(cd_key, 0.0)
                if (now_mono - last_auto) >= AUTO_RECORD_COOLDOWN_SEC:
                    _AUTO_COOLDOWN[cd_key] = now_mono
                    try:
                        await save_turning_point(
                            symbol=sym,
                            direction=auto_dir,
                            price=q["price"],
                            features=computed["features"],
                            source="auto",
                            note="系統偵測日內極值放量反轉自動歸檔",
                            db=db,
                        )
                    except Exception:
                        pass

        sym_markers = [
            {
                "id": r.get("id"),
                "direction": r.get("direction"),
                "price": r.get("price"),
                "source": r.get("source"),
                "created_at": r.get("created_at"),
                "note": r.get("note"),
            }
            for r in tp_records
            if r.get("symbol") == sym
        ][:12]

        item = {
            **q,
            **computed,
            **sim_res,
            "as_of": st.get("as_of"),
            "turning_markers": sym_markers,
        }
        stocks_out.append(item)

        if sim_res["pre_alert"]:
            alerts_out.append({
                "symbol": sym,
                "name": q["name"],
                "price": q["price"],
                "change_pct": q["change_pct"],
                "pre_alert": sim_res["pre_alert"],
                "label": sim_res["pre_alert_label"],
                "similarity": max(sim_res["up_turn_similarity"], sim_res["down_turn_similarity"]),
                "reasons": sim_res["active_reasons"],
            })

    alerts_out.sort(key=lambda a: -a["similarity"])

    snapshot = {
        "market_status": market_status,
        "market_open": market_open,
        "simulated": bool(simulate),
        "updated_at": now_dt.strftime("%Y-%m-%d %H:%M:%S"),
        "taipei_time": now_dt.strftime("%H:%M:%S"),
        "cache_ttl_sec": ttl,
        "threshold": int(threshold),
        "symbols": sym_list,
        "stocks": stocks_out,
        "alerts": alerts_out,
        "summary": {
            "total": len(stocks_out),
            "buy_count": sum(1 for s in stocks_out if s["verdict"] == "BUY"),
            "watch_count": sum(1 for s in stocks_out if s["verdict"] == "WATCH"),
            "blocked_count": sum(1 for s in stocks_out if s["verdict"] == "BLOCKED"),
            "pre_alert_count": len(alerts_out),
        },
    }
    _SHARED_CACHE[cache_key] = (now_mono, snapshot)
    return snapshot
