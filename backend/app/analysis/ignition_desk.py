"""四關看盤台（Ignition Desk）後端運算與掃描引擎。

整合策略指標：
1. 右下角橫盤箱型：近 250 日高點回檔幅度 ＋ 近 30 日箱型震幅（支撐／壓力／安全買進上限／停損參考）
2. 籌碼積累：TDCC 400 張大戶週增減 ＋ 近 20 交易日三大法人買超天數
3. SSL 趨勢翻多：10 期高點／低點移動平均通道翻多訊號
4. QQE MOD 動能點火：雙重 Wilder RSI 平滑動能柱＋布林濾網（藍柱多頭／灰柱盤整／深灰空頭）
"""

from __future__ import annotations

import asyncio
import logging
import math
from datetime import date, timedelta
from typing import Any, Optional

import numpy as np
import pandas as pd

from ..crawler import FinMindClient, StockPriceCrawler
from ..data import stock_store
from ..data.us_symbols import US_SYMBOLS, is_tw_symbol, normalize_symbol
from ..db.memcache import mem_get, mem_set

logger = logging.getLogger(__name__)

DEFAULT_CFG: dict[str, float | int] = {
    "min_drawdown_pct": 20.0,
    "max_box_amp_pct": 25.0,
    "box_days": 30,
    "stop_buffer_pct": 2.0,
    "max_safe_stop_pct": 10.0,
    "min_inst_buy_days": 8,
    "ssl_period": 10,
}

# DB-first 候選名單不足時的備援觀察池（皆為台股具流動性與代表性標的）
DEFAULT_FALLBACK_POOL: list[str] = [
    "5521", "2548", "6757", "2330", "2317", "2454",
    "2881", "2603", "2382", "3231", "2308", "2891",
]

# 離線環境常見標的中文名稱備援
_BUILTIN_NAMES: dict[str, str] = {
    "5521": "工信",
    "2548": "華固",
    "6757": "台灣虎航",
    "2330": "台積電",
    "2317": "鴻海",
    "2454": "聯發科",
    "2881": "富邦金",
    "2603": "長榮",
    "2382": "廣達",
    "3231": "緯創",
    "2308": "台達電",
    "2891": "中信金",
    "0050": "元大台灣50",
}

_STAGES = {
    4: ("滿分點火", "high"),
    3: ("蓄勢待發", "mid"),
    2: ("觀察追蹤", "low"),
    1: ("尚未成形", "none"),
    0: ("尚未成形", "none"),
}


def merge_cfg(overrides: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    cfg = dict(DEFAULT_CFG)
    if not overrides:
        return cfg
    for k, v in overrides.items():
        if v is not None and k in cfg:
            try:
                cfg[k] = int(v) if isinstance(cfg[k], int) else float(v)
            except (TypeError, ValueError):
                pass
    return cfg


def _clean_float(val: Any, digits: int = 2) -> Optional[float]:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, digits)


def compute_ema(series: pd.Series, span: int = 200) -> pd.Series:
    """指數移動平均線（EMA）。"""
    return series.astype(float).ewm(span=max(1, int(span)), adjust=False).mean()


def _wilder_rsi(close: pd.Series, period: int) -> pd.Series:
    delta = close.astype(float).diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / max(1, period), adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / max(1, period), adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    # 當 avg_loss == 0 且 avg_gain > 0 時 RSI 為 100；全平盤時為 50
    both_zero = (avg_gain == 0) & (avg_loss == 0)
    rsi = rsi.fillna(100.0)
    return rsi.where(~both_zero, 50.0)


def compute_ssl_channel(df: pd.DataFrame, period: int = 10) -> pd.DataFrame:
    """計算 SSL Channel（SMA high / SMA low 切換線與翻多標記）。"""
    n = max(2, int(period))
    out = pd.DataFrame(index=df.index)
    highs = df["high"].astype(float)
    lows = df["low"].astype(float)
    closes = df["close"].astype(float)

    sma_high = highs.rolling(window=n, min_periods=1).mean()
    sma_low = lows.rolling(window=n, min_periods=1).mean()

    hlv_arr = np.ones(len(df), dtype=int)
    prev = 1 if len(df) == 0 or closes.iloc[0] >= sma_high.iloc[0] else -1
    c_vals = closes.to_numpy()
    h_vals = sma_high.to_numpy()
    l_vals = sma_low.to_numpy()
    for i in range(len(df)):
        if c_vals[i] > h_vals[i]:
            prev = 1
        elif c_vals[i] < l_vals[i]:
            prev = -1
        hlv_arr[i] = prev

    hlv_s = pd.Series(hlv_arr, index=df.index)
    ssl_line = pd.Series(np.where(hlv_arr >= 0, l_vals, h_vals), index=df.index)
    ssl_opp = pd.Series(np.where(hlv_arr >= 0, h_vals, l_vals), index=df.index)
    prev_hlv = hlv_s.shift(1, fill_value=hlv_arr[0] if len(hlv_arr) else 1)
    flip_bull = (hlv_s == 1) & (prev_hlv != 1)

    out["sma_high"] = sma_high
    out["sma_low"] = sma_low
    out["hlv"] = hlv_s
    out["ssl_line"] = ssl_line
    out["ssl_opp"] = ssl_opp
    out["ssl_flip_bull"] = flip_bull
    return out


def compute_qqe_mod(
    close: pd.Series,
    rsi_len: int = 6,
    sf: int = 5,
    qqe_factor: float = 3.0,
    bb_len: int = 50,
    bb_mult: float = 0.35,
    rsi2_len: int = 6,
    sf2: int = 5,
    thresh2: float = 3.0,
) -> pd.DataFrame:
    """計算 QQE MOD 指標（含布林過濾與 藍柱多頭 / 灰柱盤整 / 深灰空頭）。"""
    c = close.astype(float)
    rsi1 = _wilder_rsi(c, rsi_len)
    rsi1_ma = rsi1.ewm(span=max(1, sf), adjust=False).mean()

    wilders_period = rsi_len * 2 - 1
    atr_rsi = rsi1_ma.diff().abs().fillna(0.0)
    ma_atr_rsi = atr_rsi.ewm(span=max(1, wilders_period), adjust=False).mean()
    dar = ma_atr_rsi.ewm(span=max(1, wilders_period), adjust=False).mean() * qqe_factor

    n = len(c)
    rs_vals = rsi1_ma.to_numpy()
    dar_vals = dar.to_numpy()
    longband = np.zeros(n, dtype=float)
    shortband = np.zeros(n, dtype=float)
    trend = np.ones(n, dtype=int)
    fast_tl = np.zeros(n, dtype=float)

    for i in range(n):
        nl = rs_vals[i] - dar_vals[i]
        ns = rs_vals[i] + dar_vals[i]
        if i == 0:
            longband[i] = nl
            shortband[i] = ns
            trend[i] = 1
        else:
            prev_rs = rs_vals[i - 1]
            longband[i] = max(longband[i - 1], nl) if (prev_rs > longband[i - 1] and rs_vals[i] > longband[i - 1]) else nl
            shortband[i] = min(shortband[i - 1], ns) if (prev_rs < shortband[i - 1] and rs_vals[i] < shortband[i - 1]) else ns
            if rs_vals[i] > shortband[i - 1] and prev_rs <= shortband[i - 1]:
                trend[i] = 1
            elif rs_vals[i] < longband[i - 1] and prev_rs >= longband[i - 1]:
                trend[i] = -1
            elif rs_vals[i] > shortband[i - 1]:
                trend[i] = 1
            elif rs_vals[i] < longband[i - 1]:
                trend[i] = -1
            else:
                trend[i] = trend[i - 1]
        fast_tl[i] = longband[i] if trend[i] == 1 else shortband[i]

    tl_centered = pd.Series(fast_tl - 50.0, index=c.index)
    min_p = min(max(5, bb_len), max(1, n))
    basis = tl_centered.rolling(window=bb_len, min_periods=min_p).mean().fillna(0.0)
    dev = bb_mult * tl_centered.rolling(window=bb_len, min_periods=min_p).std(ddof=0).fillna(0.0)
    upper = basis + dev
    lower = basis - dev

    rsi2 = _wilder_rsi(c, rsi2_len)
    rsi2_ma = rsi2.ewm(span=max(1, sf2), adjust=False).mean()
    qqe_val = (rsi2_ma - 50.0).fillna(0.0)
    primary = (rsi1_ma - 50.0).fillna(0.0)

    is_bull = (primary > upper) & (qqe_val > thresh2)
    is_bear = (primary < lower) & (qqe_val < -thresh2)
    state = np.where(is_bull, "bull", np.where(is_bear, "bear", "neutral"))
    label = np.where(is_bull, "藍柱多頭", np.where(is_bear, "深灰空頭", "灰柱盤整"))

    return pd.DataFrame(
        {
            "qqe_value": qqe_val,
            "qqe_primary": primary,
            "qqe_upper": upper,
            "qqe_lower": lower,
            "qqe_state": state,
            "qqe_label": label,
        },
        index=c.index,
    )


def evaluate_four_gates(
    df: pd.DataFrame,
    chip_info: Optional[dict[str, Any]] = None,
    cfg: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """對齊附圖 2 的四關買進邏輯檢核與支撐／停損／安全買進上限估算。"""
    c = merge_cfg(cfg)
    if df is None or df.empty:
        raise ValueError("K 線資料為空")

    work = df.sort_values("date").reset_index(drop=True)
    closes = work["close"].astype(float)
    highs = work["high"].astype(float)
    lows = work["low"].astype(float)
    vols = work["volume"].astype(float) if "volume" in work.columns else pd.Series(0.0, index=work.index)

    ema200_s = compute_ema(closes, 200)
    ssl_df = compute_ssl_channel(work, int(c["ssl_period"]))
    qqe_df = compute_qqe_mod(closes)

    close = float(closes.iloc[-1])
    prev_close = float(closes.iloc[-2]) if len(closes) >= 2 else close
    change = round(close - prev_close, 2)
    change_pct = round((change / prev_close) * 100.0, 2) if prev_close > 0 else 0.0
    as_of_raw = work["date"].iloc[-1]
    as_of = str(as_of_raw.date()) if hasattr(as_of_raw, "date") else str(as_of_raw)[:10]

    # 近 250 日最高價與回檔幅度
    w250 = work.tail(250)
    high_250 = float(w250["high"].max()) if not w250.empty else close
    drawdown_pct = max(0.0, ((high_250 - close) / high_250) * 100.0) if high_250 > 0 else 0.0
    drawdown_pct = round(drawdown_pct, 1)

    # 近 30 日箱型支撐／壓力／震幅
    box_n = int(c["box_days"])
    box_df = work.tail(box_n)
    box_support = round(float(box_df["low"].min()), 2)
    box_resistance = round(float(box_df["high"].max()), 2)
    box_amp_pct = round(((box_resistance - box_support) / box_support) * 100.0, 1) if box_support > 0 else 0.0

    # 近 20 日均量（張 = 股數 / 1000）
    avg_vol_lots = int(round(float(vols.tail(20).mean()) / 1000.0)) if len(vols) else 0

    ema200 = round(float(ema200_s.iloc[-1]), 2)
    ema200_gap_pct = round(((ema200 - close) / close) * 100.0, 1) if close > 0 else 0.0

    stop_buffer = float(c["stop_buffer_pct"]) / 100.0
    max_safe_stop = float(c["max_safe_stop_pct"]) / 100.0
    stop_price = round(box_support * (1.0 - stop_buffer), 2)
    stop_dist_pct = round(((stop_price - close) / close) * 100.0, 1) if close > 0 else 0.0
    safe_buy_cap = round(stop_price / max(0.05, 1.0 - max_safe_stop), 2)

    # SSL 狀態與近幾日翻多天數
    hlv = int(ssl_df["hlv"].iloc[-1])
    days_since_flip: Optional[int] = None
    if hlv == 1:
        flip_indices = np.where(ssl_df["ssl_flip_bull"].to_numpy())[0]
        if len(flip_indices):
            days_since_flip = int((len(work) - 1) - flip_indices[-1])

    qqe_val = round(float(qqe_df["qqe_value"].iloc[-1]), 1)
    qqe_state = str(qqe_df["qqe_state"].iloc[-1])
    qqe_label = str(qqe_df["qqe_label"].iloc[-1])

    # 四關判定
    g1_ok = drawdown_pct >= float(c["min_drawdown_pct"]) and box_amp_pct <= float(c["max_box_amp_pct"])
    g1_detail = f"距離回檔 {drawdown_pct:.1f}% · {box_n}日箱幅 {box_amp_pct:.1f}%"

    chip = chip_info or {}
    whale_chg = _clean_float(chip.get("whale_400_change_pct"), 2)
    whale_pct = _clean_float(chip.get("whale_400_pct"), 2)
    inst_days = chip.get("inst_buy_days_20d")
    min_inst = int(c["min_inst_buy_days"])
    g2_ok = bool(
        (whale_chg is not None and whale_chg > 0)
        or (inst_days is not None and int(inst_days) >= min_inst)
    )
    chip_parts: list[str] = []
    if whale_chg is not None:
        chip_parts.append(f"400張大戶 {whale_chg:+.2f}%")
    elif whale_pct is not None:
        chip_parts.append(f"400張持股 {whale_pct:.1f}%")
    if inst_days is not None:
        chip_parts.append(f"20日法人買超 {int(inst_days)}天")
    g2_detail = " · ".join(chip_parts) if chip_parts else "尚無籌碼資料"

    g3_ok = hlv == 1
    if g3_ok:
        if days_since_flip is not None and days_since_flip <= 5:
            ssl_summary = f"多頭 (近{max(1, days_since_flip)}日翻多)"
        else:
            ssl_summary = "多頭 (站上通道)"
    else:
        ssl_summary = "空頭整理 (未翻多)"

    g4_ok = qqe_state == "bull"
    qqe_sign = f"{qqe_val:+.1f}" if qqe_val != 0 else "0.0"
    g4_detail = f"{qqe_label} ({qqe_sign})"

    gates = [
        {"key": "box", "title": "1. 右下角橫盤箱型", "passed": g1_ok, "detail": g1_detail},
        {"key": "chip", "title": "2. 籌碼積累", "passed": g2_ok, "detail": g2_detail},
        {"key": "ssl", "title": "3. SSL 趨勢翻多", "passed": g3_ok, "detail": ssl_summary},
        {"key": "qqe", "title": "4. QQE 動能點火", "passed": g4_ok, "detail": g4_detail},
    ]
    gates_passed = sum(1 for g in gates if g["passed"])
    stage_label, ai_tier = _STAGES.get(gates_passed, ("尚未成形", "none"))

    return {
        "as_of": as_of,
        "close": round(close, 2),
        "prev_close": round(prev_close, 2),
        "change": change,
        "change_pct": change_pct,
        "drawdown_pct": drawdown_pct,
        "box_support": box_support,
        "box_resistance": box_resistance,
        "box_amp_pct": box_amp_pct,
        "avg_vol_lots": avg_vol_lots,
        "ema200": ema200,
        "ema200_gap_pct": ema200_gap_pct,
        "stop_price": stop_price,
        "stop_dist_pct": stop_dist_pct,
        "safe_buy_cap": safe_buy_cap,
        "ssl_state": "bull" if hlv == 1 else "bear",
        "ssl_label": "多頭(藍)" if hlv == 1 else "空頭(灰)",
        "ssl_summary": ssl_summary,
        "qqe_value": qqe_val,
        "qqe_state": qqe_state,
        "qqe_label": qqe_label,
        "gates": gates,
        "gates_passed": gates_passed,
        "stage_label": stage_label,
        "ai_tier": ai_tier,
        "is_ignited": gates_passed == 4,
    }


def _resample_ohlcv(df: pd.DataFrame, period: str) -> pd.DataFrame:
    if period not in ("1w", "1mo"):
        return df
    work = df.copy()
    work["date"] = pd.to_datetime(work["date"])
    work = work.set_index("date").sort_index()
    rule = "W-FRI" if period == "1w" else "ME"
    out = work.resample(rule).agg(
        {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    ).dropna(subset=["close"]).reset_index()
    return out


def build_chart_series(
    df: pd.DataFrame,
    period: str = "1d",
    cfg: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """產出主圖 K 線 + EMA200 + SSL + 箱型區間 + 點火/SSL 標記 + QQE MOD 副圖序列。"""
    c = merge_cfg(cfg)
    work = df.sort_values("date").reset_index(drop=True)
    if period in ("1w", "1mo"):
        work = _resample_ohlcv(work, period)

    closes = work["close"].astype(float)
    ema200_s = compute_ema(closes, 200)
    ssl_df = compute_ssl_channel(work, int(c["ssl_period"]))
    qqe_df = compute_qqe_mod(closes)

    candles = []
    ema200_series = []
    ssl_series = []
    qqe_series = []
    markers = []

    prev_hlv = None
    prev_qqe = None
    for i, row in work.iterrows():
        dt = row["date"]
        t_str = str(dt.date()) if hasattr(dt, "date") else str(dt)[:10]
        o = round(float(row["open"]), 2)
        h = round(float(row["high"]), 2)
        l = round(float(row["low"]), 2)
        cl = round(float(row["close"]), 2)
        vol_lots = int(round(float(row["volume"]) / 1000.0)) if not pd.isna(row["volume"]) else 0

        candles.append({"time": t_str, "open": o, "high": h, "low": l, "close": cl, "volume": vol_lots})
        ema200_series.append({"time": t_str, "value": round(float(ema200_s.iloc[i]), 2)})

        hlv = int(ssl_df["hlv"].iloc[i])
        ssl_val = round(float(ssl_df["ssl_line"].iloc[i]), 2)
        ssl_series.append({"time": t_str, "value": ssl_val, "state": "bull" if hlv == 1 else "bear"})

        q_val = round(float(qqe_df["qqe_value"].iloc[i]), 2)
        q_state = str(qqe_df["qqe_state"].iloc[i])
        q_label = str(qqe_df["qqe_label"].iloc[i])
        qqe_series.append({"time": t_str, "value": q_val, "state": q_state, "label": q_label})

        if prev_hlv is not None and hlv == 1 and prev_hlv != 1:
            markers.append({"time": t_str, "kind": "ssl", "text": "SSL"})
        if hlv == 1 and q_state == "bull" and (prev_qqe != "bull" or prev_hlv != 1):
            markers.append({"time": t_str, "kind": "ignition", "text": "點火"})
        prev_hlv = hlv
        prev_qqe = q_state

    # 最近 30 根 K 線顯示水平箱型參考線段
    box_len = min(int(c["box_days"]), len(candles))
    box_slice = candles[-box_len:] if box_len else []
    box_sup_val = min(b["low"] for b in box_slice) if box_slice else None
    box_res_val = max(b["high"] for b in box_slice) if box_slice else None
    box_support_line = [{"time": b["time"], "value": round(box_sup_val, 2)} for b in box_slice] if box_sup_val is not None else []
    box_resistance_line = [{"time": b["time"], "value": round(box_res_val, 2)} for b in box_slice] if box_res_val is not None else []

    return {
        "candles": candles,
        "ema200": ema200_series,
        "ssl": ssl_series,
        "qqe": qqe_series,
        "box_support_line": box_support_line,
        "box_resistance_line": box_resistance_line,
        "markers": markers[-24:],
    }


async def _fetch_index_quote(candidates: list[str], label: str) -> dict[str, Any]:
    end = date.today()
    start = end - timedelta(days=20)
    crawler = StockPriceCrawler()
    for sym in candidates:
        try:
            df = await crawler.get_price(sym, start.isoformat(), end.isoformat(), "1d")
            if df is not None and len(df) >= 2:
                df = df.sort_values("date")
                c_now = float(df["close"].iloc[-1])
                c_prev = float(df["close"].iloc[-2])
                chg_pct = round(((c_now - c_prev) / c_prev) * 100.0, 2) if c_prev > 0 else 0.0
                return {"label": label, "symbol": sym, "close": round(c_now, 2), "change_pct": chg_pct}
        except Exception:
            continue
    return {"label": label, "symbol": candidates[0], "close": None, "change_pct": None}


async def fetch_market_bar() -> dict[str, Any]:
    """大盤頂欄資訊：加權 / 櫃買 / 0050 大盤體制建議風險（快取 30 分鐘）。"""
    cached = mem_get("ignition:market_bar")
    if cached is not None:
        return cached

    end = date.today()
    start_420 = end - timedelta(days=420)

    async def _regime():
        try:
            df = await StockPriceCrawler().get_price("0050", start_420.isoformat(), end.isoformat(), "1d")
            if df is not None and len(df) >= 200:
                df = df.sort_values("date")
                closes = df["close"].astype(float)
                ma200 = closes.rolling(200).mean()
                now_c = float(closes.iloc[-1])
                now_ma = float(ma200.iloc[-1])
                prev_ma = float(ma200.iloc[-20]) if len(ma200) >= 20 else now_ma
                above = now_c >= now_ma
                rising = now_ma >= prev_ma
                if above and rising:
                    return {"regime": "offense", "badge": "多頭順風・建議風險 ≤ 2%", "suggested_risk_pct": 2.0, "tone": "bull"}
                if not above and not rising:
                    return {"regime": "defense", "badge": "空頭警戒・建議風險 ≤ 1%", "suggested_risk_pct": 1.0, "tone": "bear"}
                return {"regime": "neutral", "badge": "震盪中性・建議風險 ≤ 1.5%", "suggested_risk_pct": 1.5, "tone": "neutral"}
        except Exception as exc:
            logger.warning("ignition_desk market regime fallback: %s", exc)
        return {"regime": "neutral", "badge": "震盪觀察・建議風險 ≤ 1.5%", "suggested_risk_pct": 1.5, "tone": "neutral"}

    async def _twse_taiex():
        try:
            from .market_hub import fetch_twse_index_history
            bars = await fetch_twse_index_history(months=2)
            if bars:
                last = bars[-1]
                return {"label": "加權", "symbol": "TAIEX", "close": last["close"], "change_pct": last["change_pct"]}
        except Exception as exc:
            logger.debug("TWSE FMTQIK market bar fallback: %s", exc)
        return await _fetch_index_quote(["^TWII", "TAIEX"], "加權")

    async def _twse_tpex():
        try:
            import httpx

            async with httpx.AsyncClient(timeout=8, verify=False, headers={"User-Agent": "Mozilla/5.0"}) as client:
                resp = await client.get("https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=otc_o00.tw")
                if resp.status_code == 200:
                    row = (resp.json().get("msgArray") or [None])[0]
                    if row:
                        prev_raw = row.get("y")
                        last_raw = row.get("z")
                        prev = float(prev_raw) if prev_raw not in (None, "", "-") else 0.0
                        last = float(last_raw) if last_raw not in (None, "", "-") else prev
                        if last > 0:
                            pct = round(((last - prev) / prev) * 100.0, 2) if prev > 0 else None
                            return {"label": "櫃買", "symbol": "TPEX", "close": round(last, 2), "change_pct": pct}
        except Exception as exc:
            logger.debug("TPEx MIS quote fallback: %s", exc)
        return await _fetch_index_quote(["^TWOII", "^TWO"], "櫃買")

    taiex, tpex, regime = await asyncio.gather(
        _twse_taiex(),
        _twse_tpex(),
        _regime(),
    )
    res = {"taiex": taiex, "tpex": tpex, **regime}
    mem_set("ignition:market_bar", res, ttl_seconds=1800)
    return res


async def _fetch_stock_name_map() -> dict[str, str]:
    cached = mem_get("ignition:name_map")
    if cached is not None:
        return cached
    names = dict(_BUILTIN_NAMES)
    for sym, meta in US_SYMBOLS.items():
        names[sym] = meta["name"]
    try:
        df = await FinMindClient().get_stock_info()
        if df is not None and not df.empty:
            for _, row in df.iterrows():
                sid = str(row.get("stock_id", "")).strip()
                sname = str(row.get("stock_name", "")).strip()
                if sid and sname:
                    names[sid] = sname
    except Exception as exc:
        logger.debug("stock_info name lookup skipped: %s", exc)
    mem_set("ignition:name_map", names, ttl_seconds=3600)
    return names


async def _fetch_chip_info(symbol: str) -> dict[str, Any]:
    cache_key = f"ignition:chip:{symbol}"
    cached = mem_get(cache_key)
    if cached is not None:
        return cached

    info: dict[str, Any] = {"whale_400_change_pct": None, "whale_400_pct": None, "inst_buy_days_20d": None}
    if not is_tw_symbol(symbol):
        mem_set(cache_key, info, ttl_seconds=900)
        return info

    end = date.today()
    start = end - timedelta(days=40)

    async def _tdcc():
        try:
            from .chip_distribution import analyze_chip_distribution
            res = await analyze_chip_distribution(symbol)
            if isinstance(res, dict) and "error" not in res:
                structure = res.get("structure") or {}
                whale = structure.get("whale") or {}
                info["whale_400_pct"] = whale.get("percent")
                movements = res.get("movements") or []
                if movements:
                    info["whale_400_change_pct"] = movements[-1].get("whale_pct_change")
        except Exception as exc:
            logger.debug("tdcc chip skip for %s: %s", symbol, exc)

    async def _inst():
        try:
            df = await FinMindClient().get_institutional_investors(symbol, start.isoformat(), end.isoformat())
            if df is not None and not df.empty and "date" in df.columns:
                tmp = df.copy()
                tmp["buy"] = pd.to_numeric(tmp.get("buy", 0), errors="coerce").fillna(0)
                tmp["sell"] = pd.to_numeric(tmp.get("sell", 0), errors="coerce").fillna(0)
                tmp["net"] = tmp["buy"] - tmp["sell"]
                daily = tmp.groupby(tmp["date"].astype(str).str[:10])["net"].sum().sort_index().tail(20)
                if not daily.empty:
                    info["inst_buy_days_20d"] = int((daily > 0).sum())
        except Exception as exc:
            logger.debug("inst chip skip for %s: %s", symbol, exc)

    await asyncio.gather(_tdcc(), _inst())
    mem_set(cache_key, info, ttl_seconds=1800)
    return info


async def _resolve_scan_pool(explicit_symbols: Optional[list[str]] = None) -> list[str]:
    if explicit_symbols:
        return [normalize_symbol(s) for s in explicit_symbols if normalize_symbol(s)][:24]

    pool: list[str] = []
    try:
        wl = await stock_store.get_whitelist()
        for s in wl.get("symbols") or []:
            if s not in pool:
                pool.append(s)
    except Exception:
        pass

    try:
        from ..db.mongodb import get_mongodb
        db = await get_mongodb()
        stored = await db["md_price"].distinct("symbol")
        for s in sorted(stored):
            su = normalize_symbol(str(s))
            if su and su not in pool and is_tw_symbol(su):
                pool.append(su)
            if len(pool) >= 24:
                break
    except Exception:
        pass

    if not pool:
        return list(DEFAULT_FALLBACK_POOL)

    # 確保三檔展示標的優先入池，便於與範例情境對照（不重複、不超 24 檔）
    for seed in ("5521", "2548", "6757"):
        if seed not in pool and len(pool) < 24:
            pool.append(seed)
    return pool[:24]


async def get_stock_ignition_detail(
    symbol: str,
    period: str = "1d",
    cfg: Optional[dict[str, Any]] = None,
    force: bool = False,
) -> dict[str, Any]:
    """單股四關細節與主副圖序列。"""
    sym = normalize_symbol(symbol)
    c = merge_cfg(cfg)
    key = f"ignition:detail:{sym}:{period}:{hash(tuple(sorted(c.items())))}"
    if not force:
        cached = mem_get(key)
        if cached is not None:
            return cached

    end = date.today()
    lookback = 430 if period == "1d" else (1200 if period == "1w" else 2200)
    start = end - timedelta(days=lookback)

    crawler = StockPriceCrawler()
    df, chip_info, names = await asyncio.gather(
        crawler.get_price(sym, start.isoformat(), end.isoformat(), "1d"),
        _fetch_chip_info(sym),
        _fetch_stock_name_map(),
    )
    if df is None or df.empty:
        raise ValueError(f"查無 {sym} 的歷史價格資料")

    summary = evaluate_four_gates(df, chip_info, cfg=c)
    chart = build_chart_series(df, period=period, cfg=c)
    detail = {
        "symbol": sym,
        "name": names.get(sym, sym),
        "period": period,
        "source": crawler.last_source or "unknown",
        **summary,
        "chart": chart,
        "cfg": c,
    }
    mem_set(key, detail, ttl_seconds=900)
    return detail


async def scan_ignition_pool(
    symbols: Optional[list[str]] = None,
    cfg: Optional[dict[str, Any]] = None,
    force: bool = False,
) -> dict[str, Any]:
    """掃描候選股四關分數與篩選漏斗，搭配大盤頂欄。"""
    c = merge_cfg(cfg)
    pool = await _resolve_scan_pool(symbols)
    pool_key = ",".join(pool)
    cache_key = f"ignition:scan:{pool_key}:{hash(tuple(sorted(c.items())))}"
    if not force:
        cached = mem_get(cache_key)
        if cached is not None:
            return cached

    names, market = await asyncio.gather(_fetch_stock_name_map(), fetch_market_bar())
    sem = asyncio.Semaphore(4)
    end = date.today()
    start = end - timedelta(days=430)

    async def _eval_one(sym: str) -> Optional[dict[str, Any]]:
        async with sem:
            try:
                crawler = StockPriceCrawler()
                df, chip = await asyncio.gather(
                    crawler.get_price(sym, start.isoformat(), end.isoformat(), "1d"),
                    _fetch_chip_info(sym),
                )
                if df is None or len(df) < 30:
                    return None
                ev = evaluate_four_gates(df, chip, cfg=c)
                return {"symbol": sym, "name": names.get(sym, sym), **ev}
            except Exception as exc:
                logger.warning("ignition scan skip %s: %s", sym, exc)
                return None

    results = await asyncio.gather(*[_eval_one(s) for s in pool])
    items = [r for r in results if r is not None]
    items.sort(key=lambda r: (-r["gates_passed"], r["box_amp_pct"], -r["avg_vol_lots"]))

    # 計算篩選漏斗各關留存檔數
    drawdown_ok = [r for r in items if r["drawdown_pct"] >= float(c["min_drawdown_pct"])]
    box_ok = [r for r in drawdown_ok if r["box_amp_pct"] <= float(c["max_box_amp_pct"])]
    ssl_ok = [r for r in box_ok if r["ssl_state"] == "bull"]
    chip_ok = [r for r in ssl_ok if r["gates"][1]["passed"]]
    ignited = [r for r in items if r["is_ignited"]]

    as_of = max((r["as_of"] for r in items), default=end.isoformat())
    payload = {
        "as_of": as_of,
        "market": market,
        "funnel": {
            "active": len(items),
            "drawdown": len(drawdown_ok),
            "box": len(box_ok),
            "ssl": len(ssl_ok),
            "chip": len(chip_ok),
            "ignited": len(ignited),
        },
        "items": items,
        "cfg": c,
    }
    mem_set(cache_key, payload, ttl_seconds=900)
    return payload


def summarize_inst_5d(df: pd.DataFrame) -> dict[str, Any]:
    """整理個股近 5 個交易日三大法人買賣超張數（股數 ÷ 1000）與 5 日累計。"""
    if df is None or df.empty or "date" not in df.columns:
        return {"days": [], "sum_5d": None}
    work = df.copy()
    work["date_str"] = work["date"].astype(str).str[:10]
    work["buy_n"] = pd.to_numeric(work.get("buy", 0), errors="coerce").fillna(0.0)
    work["sell_n"] = pd.to_numeric(work.get("sell", 0), errors="coerce").fillna(0.0)
    work["net_lots"] = (work["buy_n"] - work["sell_n"]) / 1000.0

    dates = sorted(work["date_str"].unique())[-5:]
    days: list[dict[str, Any]] = []
    for d in dates:
        sub = work[work["date_str"] == d]
        f_lots = t_lots = d_lots = 0.0
        for _, r in sub.iterrows():
            nm = str(r.get("name") or "").lower()
            v = float(r["net_lots"])
            if "foreign" in nm:
                f_lots += v
            elif "trust" in nm:
                t_lots += v
            elif "dealer" in nm:
                d_lots += v
        days.append({
            "date": d,
            "foreign_lots": round(f_lots, 1),
            "trust_lots": round(t_lots, 1),
            "dealer_lots": round(d_lots, 1),
            "total_lots": round(f_lots + t_lots + d_lots, 1),
        })
    sum_5d = {
        "foreign_lots": round(sum(r["foreign_lots"] for r in days), 1),
        "trust_lots": round(sum(r["trust_lots"] for r in days), 1),
        "dealer_lots": round(sum(r["dealer_lots"] for r in days), 1),
        "total_lots": round(sum(r["total_lots"] for r in days), 1),
    } if days else None
    return {"days": days, "sum_5d": sum_5d}


def build_stock_levels_table(
    df: pd.DataFrame,
    major_cost_val: Optional[float] = None,
    stop_buffer_pct: float = 2.0,
    max_safe_stop_pct: float = 10.0,
) -> list[dict[str, Any]]:
    """彙整個股關鍵支撐、壓力與均線價位表（高→低排序）。"""
    if df is None or df.empty:
        return []
    work = df.sort_values("date").reset_index(drop=True)
    closes = work["close"].astype(float)
    close = float(closes.iloc[-1])

    ma20 = float(closes.rolling(min(20, len(closes))).mean().iloc[-1]) if len(closes) >= 5 else None
    ma60 = float(closes.rolling(min(60, len(closes))).mean().iloc[-1]) if len(closes) >= 20 else None
    ema200 = float(compute_ema(closes, 200).iloc[-1]) if len(closes) >= 30 else None

    w30 = work.tail(30)
    w60 = work.tail(60)
    sup30 = float(w30["low"].min())
    res30 = float(w30["high"].max())
    hi60 = float(w60["high"].max())
    stop_ref = sup30 * (1.0 - stop_buffer_pct / 100.0)
    safe_cap = stop_ref / max(0.05, 1.0 - max_safe_stop_pct / 100.0)

    candidates = [
        ("60日波段高點", hi60, "resistance"),
        ("30日箱型壓力", res30, "resistance"),
        ("年線 (EMA200)", ema200, "ma"),
        ("季線 (MA60)", ma60, "ma"),
        ("月線 (MA20)", ma20, "ma"),
        ("主力估計成本", major_cost_val, "chip"),
        ("安全買進上限", safe_cap, "risk"),
        ("30日箱型支撐", sup30, "support"),
        ("停損參考線", stop_ref, "risk"),
    ]
    rows: list[dict[str, Any]] = []
    for label, p_val, kind in candidates:
        if p_val is None or p_val <= 0 or math.isnan(p_val):
            continue
        p_round = round(float(p_val), 2)
        gap_pct = round(((p_round - close) / close) * 100.0, 2) if close > 0 else 0.0
        rows.append({
            "label": label,
            "price": p_round,
            "kind": kind,
            "relation": "above" if p_round >= close else "below",
            "gap_pct": gap_pct,
        })
    rows.sort(key=lambda r: -r["price"])
    return rows


def _build_fundamental_flags(per: Optional[float], pbr: Optional[float], div_yield: Optional[float], rev_yoy: Optional[float]) -> list[dict[str, str]]:
    flags: list[dict[str, str]] = []
    if rev_yoy is not None:
        tone = "good" if rev_yoy >= 10 else ("bad" if rev_yoy < -10 else "neutral")
        flags.append({"label": "月營收年增", "value": f"{rev_yoy:+.1f}%", "tone": tone, "note": "年增雙位數屬動能強" if tone == "good" else ("年減逾10%留意基本面" if tone == "bad" else "平穩整理")})
    else:
        flags.append({"label": "月營收年增", "value": "—", "tone": "neutral", "note": "暫無年增率資料"})

    if per is not None and per > 0:
        tone = "good" if per <= 20 else ("bad" if per >= 40 else "neutral")
        flags.append({"label": "本益比 (PER)", "value": f"{per:.1f}x", "tone": tone, "note": "估值合理偏低" if tone == "good" else ("本益比偏高需看成長" if tone == "bad" else "屬市場中性估值")})
    else:
        flags.append({"label": "本益比 (PER)", "value": "虧損/無" if per == 0 else "—", "tone": "bad" if per == 0 else "neutral", "note": "近四季無正盈餘或無資料"})

    if pbr is not None and pbr > 0:
        tone = "good" if pbr <= 2.0 else ("bad" if pbr >= 5.0 else "neutral")
        flags.append({"label": "股價淨值比 (PBR)", "value": f"{pbr:.2f}x", "tone": tone, "note": "淨值保護較高" if tone == "good" else ("淨值溢價偏高" if tone == "bad" else "區間正常")})
    else:
        flags.append({"label": "股價淨值比 (PBR)", "value": "—", "tone": "neutral", "note": "暫無 PBR 資料"})

    if div_yield is not None:
        tone = "good" if div_yield >= 4.0 else "neutral"
        flags.append({"label": "現金殖利率", "value": f"{div_yield:.2f}%", "tone": tone, "note": "具下檔殖利率支撐" if tone == "good" else "非高息股，以波段價差為主"})
    else:
        flags.append({"label": "現金殖利率", "value": "—", "tone": "neutral", "note": "暫無殖利率資料"})
    return flags


async def get_stock_extras(symbol: str, force: bool = False) -> dict[str, Any]:
    """個股四關看盤台下方 4 分頁深度情資（法人5日、支撐防雷、三個月行事曆、多空新聞輿情）。"""
    sym = normalize_symbol(symbol)
    cache_key = f"ignition:extras_v2:{sym}"
    if not force:
        cached = mem_get(cache_key)
        if cached is not None:
            return cached

    today = date.today()
    start_30 = (today - timedelta(days=30)).isoformat()
    start_450 = (today - timedelta(days=460)).isoformat()
    end_iso = today.isoformat()
    names = await _fetch_stock_name_map()
    stock_name = names.get(sym, sym)

    async def _inst_task():
        if not is_tw_symbol(sym):
            return {"days": [], "sum_5d": None}
        try:
            df = await FinMindClient().get_institutional_investors(sym, start_30, end_iso)
            return summarize_inst_5d(df)
        except Exception as exc:
            logger.debug("extras inst skip %s: %s", sym, exc)
            return {"days": [], "sum_5d": None}

    async def _chip_task():
        if not is_tw_symbol(sym):
            return None
        try:
            from ..api.chip import _build_chip_analysis
            c = await _build_chip_analysis(sym, 90)
            dist = c.get("distribution") or {}
            st = dist.get("structure") or {}
            mvs = dist.get("movements") or []
            last_mv = mvs[-1] if mvs else {}
            return {
                "data_date": dist.get("data_date"),
                "whale_400_pct": (st.get("whale") or {}).get("percent"),
                "mega_1000_pct": (st.get("mega") or {}).get("percent"),
                "retail_pct": (st.get("retail") or {}).get("percent"),
                "whale_400_change": last_mv.get("whale_pct_change"),
                "mega_1000_change": last_mv.get("mega_pct_change"),
                "major_cost": c.get("major_cost"),
                "margin_ratio": c.get("margin_ratio"),
                "day_trade": c.get("day_trade"),
                "chip_health": c.get("chip_health"),
            }
        except Exception as exc:
            logger.debug("extras chip skip %s: %s", sym, exc)
            return None

    async def _fund_task():
        if not is_tw_symbol(sym):
            return {"per": None, "pbr": None, "dividend_yield": None, "rev_month": None, "rev_yi": None, "rev_yoy": None, "flags": []}
        per = pbr = dy = rev_month = rev_yi = rev_yoy = None
        try:
            vdf = await FinMindClient().get_valuation(sym, start_30, end_iso)
            if vdf is not None and not vdf.empty:
                last_v = vdf.sort_values("date").iloc[-1]
                per = _clean_float(last_v.get("PER"), 2)
                pbr = _clean_float(last_v.get("PBR"), 2)
                dy = _clean_float(last_v.get("dividend_yield"), 2)
        except Exception as exc:
            logger.debug("extras val skip %s: %s", sym, exc)
        try:
            from ..crawler import FundamentalCrawler
            revs = await FundamentalCrawler().get_monthly_revenue(sym, start_450, end_iso)
            if revs:
                revs.sort(key=lambda r: r["month"])
                last_r = revs[-1]
                rev_month = last_r.get("month")
                rev_val = _clean_float(last_r.get("revenue"), 0)
                rev_yi = round(rev_val / 1e8, 2) if rev_val is not None else None
                rev_yoy = _clean_float(last_r.get("yoy"), 2)
        except Exception as exc:
            logger.debug("extras rev skip %s: %s", sym, exc)
        return {
            "per": per,
            "pbr": pbr,
            "dividend_yield": dy,
            "rev_month": rev_month,
            "rev_yi": rev_yi,
            "rev_yoy": rev_yoy,
            "flags": _build_fundamental_flags(per, pbr, dy, rev_yoy),
        }

    async def _price_task():
        try:
            return await StockPriceCrawler().get_price(sym, (today - timedelta(days=430)).isoformat(), end_iso, "1d")
        except Exception:
            return pd.DataFrame()

    async def _exdiv_task():
        try:
            from .market_hub import fetch_exdiv_three_months
            all_ex = await fetch_exdiv_three_months(today)
            return [e for e in all_ex if e["symbol"] == sym]
        except Exception:
            return []

    async def _news_task():
        try:
            from .market_hub import classify_news_sentiment
            from .social_buzz import analyze_social_buzz
            bz = await analyze_social_buzz(sym, stock_name)

            def _tag_list(rows):
                tagged = []
                for item in rows or []:
                    if not isinstance(item, dict):
                        continue
                    s_code, s_lbl = classify_news_sentiment(item.get("title", ""))
                    tagged.append({**item, "sentiment": s_code, "sentiment_label": s_lbl})
                return tagged

            return {
                "buzz_score": bz.get("buzz_score"),
                "buzz_level": bz.get("buzz_level"),
                "sentiment_label": bz.get("sentiment_label"),
                "ptt_posts": _tag_list((bz.get("ptt") or {}).get("posts")),
                "news_articles": _tag_list((bz.get("news") or {}).get("articles")),
                "finance_articles": _tag_list((bz.get("finance_news") or {}).get("articles")),
            }
        except Exception as exc:
            logger.debug("extras news skip %s: %s", sym, exc)
            return {"buzz_score": None, "buzz_level": "—", "sentiment_label": "—", "ptt_posts": [], "news_articles": [], "finance_articles": []}

    inst_5d, chip_deep, fundamentals, price_df, sym_ex3m, news = await asyncio.gather(
        _inst_task(), _chip_task(), _fund_task(), _price_task(), _exdiv_task(), _news_task()
    )

    mc = (chip_deep or {}).get("major_cost") or {}
    levels_table = build_stock_levels_table(price_df, major_cost_val=mc.get("cost"))
    above_lv = [lv for lv in levels_table if lv.get("relation") == "above"]
    below_lv = [lv for lv in levels_table if lv.get("relation") == "below"]
    nearest_resistance = above_lv[-1] if above_lv else None
    nearest_support = below_lv[0] if below_lv else None
    latest_close = None
    if price_df is not None and not price_df.empty:
        latest_close = _clean_float(price_df.sort_values("date")["close"].iloc[-1], 2)

    from .event_desk import load_builtin_events, statutory_events
    from .market_hub import build_three_month_calendar

    calendar_months = build_three_month_calendar(today, sym_ex3m)
    # 若為該個股專屬事件（名稱／代號命中）在 events 中加標記 matched_stock
    tagged_events = []
    for ev in calendar_months.get("events") or []:
        txt = f"{ev.get('title', '')}"
        tagged_events.append({
            **ev,
            "matched_stock": bool(sym in txt or (stock_name and stock_name in txt)),
        })
    calendar_months["events"] = tagged_events

    end_30 = today + timedelta(days=30)
    sym_exdiv_30d = [e for e in sym_ex3m if end_iso <= str(e.get("date") or "") <= end_30.isoformat()]
    cal_events = []
    for ev in load_builtin_events():
        d = ev.get("date", "")
        if end_iso <= d <= end_30.isoformat():
            txt = f"{ev.get('title', '')} {ev.get('note', '')}"
            if sym in txt or (stock_name and stock_name in txt) or ev.get("importance", 1) >= 3:
                cal_events.append({
                    "date": d,
                    "title": ev.get("title"),
                    "category": ev.get("category"),
                    "matched_stock": bool(sym in txt or (stock_name and stock_name in txt)),
                })
    stat_rev = [ev for ev in statutory_events(today, end_30) if str(ev.get("id", "")).startswith("twrev-")]

    res = {
        "symbol": sym,
        "name": stock_name,
        "as_of": end_iso,
        "close": latest_close,
        "nearest_resistance": nearest_resistance,
        "nearest_support": nearest_support,
        "inst_5d": inst_5d,
        "chip_deep": chip_deep,
        "levels_table": levels_table,
        "fundamentals": fundamentals,
        "calendar_30d": {
            "ex_dividends": sym_exdiv_30d,
            "revenue_deadlines": [{"date": e["date"], "title": e["title"]} for e in stat_rev],
            "events": sorted(cal_events, key=lambda x: (x["date"], not x["matched_stock"]))[:8],
        },
        "calendar_months": calendar_months,
        "news": news,
    }
    mem_set(cache_key, res, ttl_seconds=900)
    return res
