"""大盤一頁通（Market Hub）後端聚合引擎。

優先使用免費官方來源（0 消耗 FinMind 額度）：
- TWSE `FMTQIK`：加權指數日行情與成交金額 → 算 MA20 / MA60 / MA200 與 20/60 日支撐壓力點
- TWSE `BFI82U`：三大法人近 5 交易日現貨買賣超（億）
- TWSE `TWT48U_ALL`：未來 30 天上市除權息預告
- 複用 `event_desk`、`market_lights`、`sector_rotation`、`social_buzz`、`FinMindClient`（TX 期貨／全市場融資）
"""

from __future__ import annotations

import asyncio
import calendar
import logging
import math
import re
from datetime import date, datetime, timedelta
from typing import Any, Optional
from urllib.parse import quote

import httpx
import pandas as pd

from ..crawler import FinMindClient, StockPriceCrawler
from ..data.open_data import roc_to_iso, to_num
from ..db.memcache import mem_get, mem_set

logger = logging.getLogger(__name__)

TWSE_FMTQIK_URL = "https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK"
TWSE_MI_5MINS_HIST_URL = "https://www.twse.com.tw/rwd/zh/TAIEX/MI_5MINS_HIST"
TWSE_BFI82U_URL = "https://www.twse.com.tw/rwd/zh/fund/BFI82U"
TWSE_TWT48U_URL = "https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL"
TWSE_TWT49U_URL = "https://www.twse.com.tw/rwd/zh/exRight/TWT49U"
TPEX_EXDIV_URL = "https://www.tpex.org.tw/openapi/v1/tpex_mainboard_exright_preannounce"
CNYES_QUOTE_URL = "https://ws.api.cnyes.com/ws/api/v1/quote/quotes"
CBOE_VIX_CSV_URL = "https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv"
FRANKFURTER_URL = "https://api.frankfurter.dev/v1"

DEFAULT_ADR_PRESETS: list[dict[str, str]] = [
    {"symbol": "TSM", "label": "台積電 ADR"},
    {"symbol": "UMC", "label": "聯電 ADR"},
    {"symbol": "ASX", "label": "日月光 ADR"},
    {"symbol": "CHT", "label": "中華電 ADR"},
    {"symbol": "IMOS", "label": "南茂 ADR"},
    {"symbol": "HIMX", "label": "奇景光電 ADR"},
]
DEFAULT_ADR_SYMBOLS = ["TSM", "UMC", "ASX", "CHT"]
_ADR_NAME_MAP = {p["symbol"]: p["label"] for p in DEFAULT_ADR_PRESETS}

_BULL_NEWS_CUES = (
    "大漲", "漲停", "反彈", "站上", "創高", "新高", "創歷史", "回補", "買超",
    "狂飆", "強漲", "走揚", "回溫", "升評", "調升", "利多", "翻紅", "吸金",
    "領漲", "反攻", "紅盤", "看好", "湧入", "加碼", "降息", "大買", "收紅",
    "強勢", "大漲點", "漲逾", "勁揚",
)
_BEAR_NEWS_CUES = (
    "暴跌", "重挫", "崩盤", "大崩", "下殺", "跌停", "提款", "賣超", "失守",
    "破底", "跳水", "空單攀", "空單破", "空單創", "淨空", "示警", "慘", "利空",
    "重摔", "跌破", "危機", "關稅", "衰退", "升息", "黑天鵝", "大逃殺", "重跌",
    "走跌", "翻黑", "急殺", "重挫", "砍倉", "斷頭",
)

_HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"}


def _third_wednesday(y: int, m: int) -> date:
    d = date(y, m, 1)
    return d + timedelta(days=(2 - d.weekday()) % 7 + 14)


# ─────────────────────────── 純函式：官方資料解析 ───────────────────────────

def parse_twse_fmtqik(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """證交所 `FMTQIK`（每日市場成交資訊）→ 遞增日期列清單。"""
    if not isinstance(payload, dict) or str(payload.get("stat", "")).upper() != "OK":
        return []
    out: list[dict[str, Any]] = []
    for row in payload.get("data") or []:
        if not isinstance(row, list) or len(row) < 6:
            continue
        iso = roc_to_iso(row[0])
        close = to_num(row[4])
        chg = to_num(row[5])
        amt = to_num(row[2])
        if not iso or close is None:
            continue
        close_f = float(close)
        chg_f = float(chg) if chg is not None else 0.0
        prev_c = close_f - chg_f
        chg_pct = round((chg_f / prev_c) * 100.0, 2) if prev_c > 0 else 0.0
        out.append({
            "date": iso,
            "close": round(close_f, 2),
            "change": round(chg_f, 2),
            "change_pct": chg_pct,
            "amount_yi": round(float(amt) / 1e8, 1) if amt is not None else None,
        })
    out.sort(key=lambda r: r["date"])
    return out


def parse_twse_bfi82u(day_iso: str, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
    """證交所 `BFI82U`（三大法人買賣金額統計表）→ 單位：億元。"""
    if not isinstance(payload, dict) or str(payload.get("stat", "")).upper() != "OK":
        return None
    rows = payload.get("data") or []
    if not rows:
        return None
    foreign_amt = 0.0
    trust_amt = 0.0
    dealer_amt = 0.0
    total_amt: Optional[float] = None
    for row in rows:
        if not isinstance(row, list) or len(row) < 4:
            continue
        name = str(row[0]).strip()
        net = to_num(row[3])
        if net is None:
            continue
        val = float(net)
        if "外資" in name:
            foreign_amt += val
        elif "投信" in name:
            trust_amt += val
        elif "自營商" in name:
            dealer_amt += val
        elif name == "合計":
            total_amt = val
    if total_amt is None:
        total_amt = foreign_amt + trust_amt + dealer_amt
    return {
        "date": day_iso,
        "foreign_yi": round(foreign_amt / 1e8, 2),
        "trust_yi": round(trust_amt / 1e8, 2),
        "dealer_yi": round(dealer_amt / 1e8, 2),
        "total_yi": round(total_amt / 1e8, 2),
    }


def _extract_div_field(row: dict[str, Any], *keys: str) -> Optional[float]:
    for k in keys:
        v = to_num(row.get(k))
        if v is not None:
            return round(float(v), 3)
    return None


def parse_twse_exdiv(
    rows: list[dict[str, Any]],
    today: date,
    horizon_days: int = 30,
    market: str = "TWSE",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[dict[str, Any]]:
    """證交所 `TWT48U_ALL` / 櫃買除權息預告 → 依日期區間過濾。"""
    s_bound = start_date or today
    e_bound = end_date or (today + timedelta(days=horizon_days))
    out: list[dict[str, Any]] = []
    for r in rows or []:
        if not isinstance(r, dict):
            continue
        raw_d = r.get("Date") or r.get("ExdividendDate") or r.get("除權息日期")
        iso = roc_to_iso(raw_d)
        if not iso:
            continue
        try:
            d_obj = date.fromisoformat(iso)
        except ValueError:
            continue
        if not (s_bound <= d_obj <= e_bound):
            continue
        sym = str(r.get("Code") or r.get("SecuritiesCompanyCode") or "").strip().upper()
        name = str(r.get("Name") or r.get("CompanyName") or "").strip()
        if not sym:
            continue
        kind = str(r.get("Exdividend") or r.get("RightsOrDividend") or "除權息").strip() or "除權息"
        cash_div = _extract_div_field(r, "CashDividend", "CashDividendPerShare")
        stock_div = _extract_div_field(r, "StockDividendRatio", "ShareDividendPerShare")
        out.append({
            "date": iso,
            "symbol": sym,
            "name": name,
            "kind": kind,
            "cash_dividend": cash_div,
            "stock_dividend": stock_div,
            "market": market,
        })
    out.sort(key=lambda x: (x["date"], x["symbol"]))
    return out


def parse_twse_mi_5mins_hist(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """證交所 `MI_5MINS_HIST` 回應轉標準化大盤日 OHLC（開／高／低／收）。"""
    if not isinstance(payload, dict) or payload.get("stat") != "OK":
        return []
    out: list[dict[str, Any]] = []
    for row in payload.get("data") or []:
        if not isinstance(row, (list, tuple)) or len(row) < 5:
            continue
        iso = roc_to_iso(row[0])
        o_v, h_v, l_v, c_v = to_num(row[1]), to_num(row[2]), to_num(row[3]), to_num(row[4])
        if not iso or o_v is None or h_v is None or l_v is None or c_v is None:
            continue
        if o_v <= 0 or h_v <= 0 or l_v <= 0 or c_v <= 0:
            continue
        out.append({
            "date": iso,
            "open": round(float(o_v), 2),
            "high": round(float(h_v), 2),
            "low": round(float(l_v), 2),
            "close": round(float(c_v), 2),
        })
    out.sort(key=lambda r: r["date"])
    return out


def build_index_kline(
    bars: list[dict[str, Any]],
    ohlc_map: Optional[dict[str, dict[str, Any]]] = None,
    tail_days: int = 200,
) -> dict[str, Any]:
    """整合大盤日 K 線（開高低收＋成交金額）與 MA5／MA20／MA60／MA200 均線序列。"""
    if not bars:
        return {"candles": [], "ma5": [], "ma20": [], "ma60": [], "ma200": []}

    s = pd.Series([float(b["close"]) for b in bars], dtype=float)
    ma_series = {
        "ma5": s.rolling(5, min_periods=5).mean(),
        "ma20": s.rolling(20, min_periods=20).mean(),
        "ma60": s.rolling(60, min_periods=60).mean(),
        "ma200": s.rolling(200, min_periods=120).mean(),
    }

    start_idx = max(0, len(bars) - max(1, tail_days))
    candles: list[dict[str, Any]] = []
    ma5_pts: list[dict[str, Any]] = []
    ma20_pts: list[dict[str, Any]] = []
    ma60_pts: list[dict[str, Any]] = []
    ma200_pts: list[dict[str, Any]] = []

    for idx in range(start_idx, len(bars)):
        b = bars[idx]
        d = b["date"]
        c_val = float(b["close"])
        ov = (ohlc_map or {}).get(d)
        if ov:
            o_val = float(ov["open"])
            h_val = max(float(ov["high"]), o_val, c_val)
            l_val = min(float(ov["low"]), o_val, c_val)
        else:
            prev_c = float(bars[idx - 1]["close"]) if idx > 0 else c_val
            o_val = prev_c
            h_val = max(o_val, c_val)
            l_val = min(o_val, c_val)
        candles.append({
            "time": d,
            "open": round(o_val, 2),
            "high": round(h_val, 2),
            "low": round(l_val, 2),
            "close": round(c_val, 2),
            "amount_yi": b.get("amount_yi"),
        })
        for key_name, bucket in (("ma5", ma5_pts), ("ma20", ma20_pts), ("ma60", ma60_pts), ("ma200", ma200_pts)):
            v = ma_series[key_name].iloc[idx]
            if pd.notna(v):
                bucket.append({"time": d, "value": round(float(v), 2)})

    return {
        "candles": candles,
        "ma5": ma5_pts,
        "ma20": ma20_pts,
        "ma60": ma60_pts,
        "ma200": ma200_pts,
    }


def compute_index_levels(
    bars: list[dict[str, Any]],
    ohlc_map: Optional[dict[str, dict[str, Any]]] = None,
) -> dict[str, Any]:
    """依大盤日行情算出均線與 20/60 日真實高低支撐壓力階梯。"""
    if not bars:
        return {"close": None, "levels": []}
    s = pd.Series([float(b["close"]) for b in bars], dtype=float)
    highs = pd.Series(
        [float((ohlc_map or {}).get(b["date"], {}).get("high") or b.get("high") or b["close"]) for b in bars],
        dtype=float,
    )
    lows = pd.Series(
        [float((ohlc_map or {}).get(b["date"], {}).get("low") or b.get("low") or b["close"]) for b in bars],
        dtype=float,
    )
    latest = bars[-1]
    close = float(latest["close"])

    def _ma(w: int) -> Optional[float]:
        if len(s) < min(w, 5):
            return None
        v = float(s.rolling(window=min(w, len(s)), min_periods=min(w, len(s))).mean().iloc[-1])
        return round(v, 2) if not math.isnan(v) else None

    ma5 = _ma(5)
    ma20 = _ma(20)
    ma60 = _ma(60)
    ma200 = float(round(s.rolling(window=min(200, len(s))).mean().iloc[-1], 2)) if len(s) >= 120 else None

    w20_hi = highs.tail(min(20, len(highs)))
    w20_lo = lows.tail(min(20, len(lows)))
    w60_hi = highs.tail(min(60, len(highs)))
    w60_lo = lows.tail(min(60, len(lows)))
    sup_20 = round(float(w20_lo.min()), 2)
    res_20 = round(float(w20_hi.max()), 2)
    sup_60 = round(float(w60_lo.min()), 2)
    res_60 = round(float(w60_hi.max()), 2)

    candidates = [
        ("60日區間壓力", res_60, "resistance"),
        ("20日區間壓力", res_20, "resistance"),
        ("年線 (MA200)", ma200, "ma"),
        ("季線 (MA60)", ma60, "ma"),
        ("月線 (MA20)", ma20, "ma"),
        ("週線 (MA5)", ma5, "ma"),
        ("20日區間支撐", sup_20, "support"),
        ("60日區間支撐", sup_60, "support"),
    ]
    levels: list[dict[str, Any]] = []
    for label, price, kind in candidates:
        if price is None or price <= 0:
            continue
        gap_pts = round(price - close, 2)
        gap_pct = round((gap_pts / close) * 100.0, 2) if close > 0 else 0.0
        levels.append({
            "label": label,
            "price": price,
            "kind": kind,
            "relation": "above" if price >= close else "below",
            "gap_pts": gap_pts,
            "gap_pct": gap_pct,
        })
    levels.sort(key=lambda lv: -lv["price"])

    above_list = [lv for lv in levels if lv["price"] > close]
    below_list = [lv for lv in levels if lv["price"] < close]
    nearest_resistance = above_list[-1] if above_list else None
    nearest_support = below_list[0] if below_list else None

    return {
        "as_of": latest["date"],
        "close": close,
        "change": latest.get("change"),
        "change_pct": latest.get("change_pct"),
        "amount_yi": latest.get("amount_yi"),
        "ma5": ma5,
        "ma20": ma20,
        "ma60": ma60,
        "ma200": ma200,
        "sup_20": sup_20,
        "res_20": res_20,
        "sup_60": sup_60,
        "res_60": res_60,
        "nearest_resistance": nearest_resistance,
        "nearest_support": nearest_support,
        "levels": levels,
    }


def summarize_futures_5d(df: pd.DataFrame) -> dict[str, Any]:
    """整理台指期（TX）三大法人近 5 日多單／空單／淨未平倉與增減。"""
    empty = {"days": [], "latest": None}
    if df is None or df.empty or "date" not in df.columns:
        return empty

    work = df.copy()
    work["date_str"] = work["date"].astype(str).str[:10]
    dates = sorted(work["date_str"].unique())[-6:]  # 取 6 天以便算首日基準變化
    if not dates:
        return empty

    def _num_col(row: pd.Series, *names: str) -> Optional[float]:
        for col in names:
            if col in row and row[col] is not None and not pd.isna(row[col]):
                return float(row[col])
        return None

    daily_rows: list[dict[str, Any]] = []
    for d in dates:
        sub = work[work["date_str"] == d]
        rec: dict[str, Any] = {
            "date": d,
            "foreign_long": 0,
            "foreign_short": 0,
            "foreign_net": 0,
            "trust_net": 0,
            "dealer_net": 0,
            "total_net": 0,
            "foreign_net_yi": None,
        }
        has_vol = False
        for _, r in sub.iterrows():
            who = str(r.get("institutional_investors") or "").strip()
            l_vol = _num_col(r, "long_open_interest_balance_volume", "long_deal_volume")
            s_vol = _num_col(r, "short_open_interest_balance_volume", "short_deal_volume")
            l_amt = _num_col(r, "long_open_interest_balance_amount")
            s_amt = _num_col(r, "short_open_interest_balance_amount")
            if l_vol is not None and s_vol is not None:
                has_vol = True
                net_vol = int(round(l_vol - s_vol))
            else:
                net_vol = 0
            if who == "外資":
                if l_vol is not None and s_vol is not None:
                    rec["foreign_long"] = int(round(l_vol))
                    rec["foreign_short"] = int(round(s_vol))
                    rec["foreign_net"] += net_vol
                if l_amt is not None and s_amt is not None:
                    rec["foreign_net_yi"] = round((l_amt - s_amt) / 1e5, 1)
            elif who == "投信":
                rec["trust_net"] += net_vol
            elif who == "自營商":
                rec["dealer_net"] += net_vol
        rec["total_net"] = rec["foreign_net"] + rec["trust_net"] + rec["dealer_net"]
        rec["has_contracts"] = has_vol
        daily_rows.append(rec)

    for idx in range(len(daily_rows)):
        if idx > 0:
            daily_rows[idx]["foreign_chg_1d"] = daily_rows[idx]["foreign_net"] - daily_rows[idx - 1]["foreign_net"]
        else:
            daily_rows[idx]["foreign_chg_1d"] = None

    last5 = daily_rows[-5:]
    latest = dict(last5[-1])
    if len(daily_rows) >= 2:
        latest["foreign_chg_1d"] = last5[-1]["foreign_net"] - daily_rows[-2]["foreign_net"]
        latest["foreign_chg_5d"] = last5[-1]["foreign_net"] - daily_rows[0]["foreign_net"]
    else:
        latest["foreign_chg_1d"] = 0
        latest["foreign_chg_5d"] = 0
    return {"days": last5, "latest": latest}


def build_upcoming_calendar(
    today: date,
    exdiv_items: list[dict[str, Any]],
    horizon_days: int = 30,
) -> dict[str, Any]:
    """整合未來 30 天重大行事曆（事件日曆、台指期結算、法定營收／財報、休市與除權息）。"""
    from .event_desk import holiday_events, load_builtin_events, statutory_events

    end = today + timedelta(days=horizon_days)
    start_iso = today.isoformat()
    end_iso = end.isoformat()

    events: list[dict[str, Any]] = []
    for ev in load_builtin_events():
        d = ev.get("date", "")
        if start_iso <= d <= end_iso:
            events.append({
                "id": ev.get("id"),
                "date": d,
                "title": ev.get("title"),
                "category": ev.get("category"),
                "importance": ev.get("importance", 2),
                "time_note": ev.get("time_note") or "",
                "source_url": ev.get("source_url") or "",
            })

    for ev in statutory_events(today, end) + holiday_events(today, end):
        events.append({
            "id": ev.get("id"),
            "date": ev.get("date"),
            "title": ev.get("title"),
            "category": ev.get("category"),
            "importance": ev.get("importance", 2),
            "time_note": ev.get("time_note") or "",
            "source_url": ev.get("source_url") or "",
        })

    # 加入未來 30 天內每月第三個週三台指期結算日
    y, m = today.year, today.month
    for _ in range(2):
        settle = _third_wednesday(y, m)
        if today <= settle <= end:
            events.append({
                "id": f"tx-settle-{settle.isoformat()}",
                "date": settle.isoformat(),
                "title": f"{y}/{m:02d} 台指期貨／選擇權月結算日",
                "category": "futures_settlement",
                "importance": 3,
                "time_note": "13:30 收盤結算，前兩日留意正逆價差與轉倉量",
                "source_url": "https://www.taifex.com.tw/",
            })
        m += 1
        if m == 13:
            y, m = y + 1, 1

    events.sort(key=lambda e: (e["date"], -int(e.get("importance") or 1)))
    revenue_due = next((e for e in events if str(e.get("id", "")).startswith("twrev-")), None)
    return {
        "range": {"start": start_iso, "end": end_iso},
        "revenue_deadline": revenue_due,
        "events": events,
        "ex_dividends": exdiv_items,
    }


def _shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    total = year * 12 + (month - 1) + delta
    return divmod(total, 12)[0], divmod(total, 12)[1] + 1


def parse_twse_twt49u(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """解析證交所 `TWT49U` 歷史除權息結果表（含上月／本月已除權息個股）。"""
    if not isinstance(payload, dict) or payload.get("stat") != "OK":
        return []
    out: list[dict[str, Any]] = []
    for row in payload.get("data") or []:
        if not isinstance(row, (list, tuple)) or len(row) < 7:
            continue
        m = re.match(r"(\d{2,3})年(\d{1,2})月(\d{1,2})日", str(row[0] or "").strip())
        if not m:
            continue
        iso = f"{int(m.group(1)) + 1911:04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
        sym = str(row[1] or "").strip().upper()
        name = str(row[2] or "").strip()
        if not sym:
            continue
        val = to_num(row[5]) or 0.0
        kind = str(row[6] or "除權息").strip() or "除權息"
        cash_div = round(float(val), 2) if "息" in kind else 0.0
        stock_div = round(float(val), 2) if ("權" in kind and "息" not in kind) else 0.0
        out.append({
            "date": iso,
            "symbol": sym,
            "name": name,
            "kind": kind,
            "cash_dividend": cash_div,
            "stock_dividend": stock_div,
            "market": "TWSE",
        })
    out.sort(key=lambda r: (r["date"], r["symbol"]))
    return out


def build_three_month_calendar(
    today: date,
    exdiv_items: list[dict[str, Any]],
) -> dict[str, Any]:
    """建構「上月／本月／次月」三個月可切換月曆資料。"""
    from .event_desk import holiday_events, load_builtin_events, statutory_events

    prev_y, prev_m = _shift_month(today.year, today.month, -1)
    next_y, next_m = _shift_month(today.year, today.month, 1)
    months = [
        {"key": f"{prev_y:04d}-{prev_m:02d}", "year": prev_y, "month": prev_m, "tag": "上月"},
        {"key": f"{today.year:04d}-{today.month:02d}", "year": today.year, "month": today.month, "tag": "本月"},
        {"key": f"{next_y:04d}-{next_m:02d}", "year": next_y, "month": next_m, "tag": "次月"},
    ]
    start_bound = date(prev_y, prev_m, 1)
    end_bound = date(next_y, next_m, calendar.monthrange(next_y, next_m)[1])
    start_iso = start_bound.isoformat()
    end_iso = end_bound.isoformat()

    events: list[dict[str, Any]] = []
    seen_ev: set[tuple[str, str]] = set()

    def _add_ev(ev: dict[str, Any]):
        d = str(ev.get("date") or "")
        t = str(ev.get("title") or "")
        if not d or not t or not (start_iso <= d <= end_iso):
            return
        k = (d, t)
        if k in seen_ev:
            return
        seen_ev.add(k)
        events.append({
            "id": ev.get("id") or f"{d}-{len(events)}",
            "date": d,
            "title": t,
            "category": ev.get("category") or "event",
            "importance": ev.get("importance", 2),
            "time_note": ev.get("time_note") or "",
            "source_url": ev.get("source_url") or "",
        })

    for ev in load_builtin_events():
        _add_ev(ev)
    for ev in statutory_events(start_bound, end_bound) + holiday_events(start_bound, end_bound):
        _add_ev(ev)
    for m_info in months:
        settle = _third_wednesday(m_info["year"], m_info["month"])
        _add_ev({
            "id": f"tx-settle-{settle.isoformat()}",
            "date": settle.isoformat(),
            "title": f"{m_info['year']}/{m_info['month']:02d} 台指期貨／選擇權月結算日",
            "category": "futures_settlement",
            "importance": 3,
            "time_note": "13:30 收盤結算，前兩日留意正逆價差與轉倉量",
            "source_url": "https://www.taifex.com.tw/",
        })

    events.sort(key=lambda e: (e["date"], -int(e.get("importance") or 1)))
    filtered_ex = [
        ex for ex in (exdiv_items or [])
        if start_iso <= str(ex.get("date") or "") <= end_iso
    ]
    filtered_ex.sort(key=lambda r: (r["date"], r["symbol"]))
    return {
        "months": months,
        "current_month": f"{today.year:04d}-{today.month:02d}",
        "today": today.isoformat(),
        "events": events,
        "ex_dividends": filtered_ex,
    }


def classify_news_sentiment(title: str) -> tuple[str, str]:
    """依標題關鍵字判定（bull/利多、bear/利空、neutral/持平）。"""
    txt = str(title or "").strip()
    if not txt:
        return "neutral", "持平"
    bull_hits = sum(1 for kw in _BULL_NEWS_CUES if kw in txt)
    bear_hits = sum(1 for kw in _BEAR_NEWS_CUES if kw in txt)
    if bull_hits > bear_hits:
        return "bull", "利多"
    if bear_hits > bull_hits:
        return "bear", "利空"
    return "neutral", "持平"


def parse_cnyes_quotes(payload: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """解析鉅亨網報價 API（`ws.api.cnyes.com/ws/api/v1/quote/quotes`）。"""
    out: dict[str, dict[str, Any]] = {}
    if not isinstance(payload, dict) or payload.get("statusCode") != 200:
        return out
    for item in payload.get("data") or []:
        if not isinstance(item, dict):
            continue
        sym_key = str(item.get("0") or "").strip()
        if not sym_key:
            continue
        close_v = to_num(item.get("6"))
        prev_v = to_num(item.get("21"))
        pct_v = to_num(item.get("56"))
        if pct_v is None and close_v is not None and prev_v and float(prev_v) > 0:
            pct_v = ((float(close_v) - float(prev_v)) / float(prev_v)) * 100.0
        out[sym_key] = {
            "code": sym_key,
            "name": str(item.get("200009") or "").strip(),
            "close": round(float(close_v), 4) if close_v is not None else None,
            "prev_close": round(float(prev_v), 4) if prev_v is not None else None,
            "change_pct": round(float(pct_v), 2) if pct_v is not None else None,
            "ts": item.get("200007"),
        }
    return out


def parse_cboe_vix_csv(csv_text: str) -> Optional[dict[str, Any]]:
    """解析 CBOE 官方 `VIX_History.csv` 最後兩個交易日收盤點數。"""
    closes: list[float] = []
    for line in (csv_text or "").splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 5 or parts[0].upper() == "DATE":
            continue
        c = to_num(parts[4])
        if c is not None and float(c) > 0:
            closes.append(float(c))
    if not closes:
        return None
    c_now = closes[-1]
    c_prev = closes[-2] if len(closes) >= 2 else None
    pct = round(((c_now - c_prev) / c_prev) * 100.0, 2) if c_prev and c_prev > 0 else None
    return {"symbol": "^VIX", "label": "VIX 恐慌", "close": round(c_now, 2), "change_pct": pct}


def build_fx_series(
    twd_rows: list[dict[str, Any]],
    frankfurter_payload: Optional[dict[str, Any]],
    live_quotes: Optional[dict[str, dict[str, Any]]] = None,
) -> dict[str, Any]:
    """整合近 30 天 台幣/韓幣/日幣/人民幣 對美元走勢（含原值與起始日累計變動%）。"""
    meta = [
        ("TWD", "台幣 TWD", "FX:USDTWD:FOREX", 3),
        ("KRW", "韓幣 KRW", "FX:USDKRW:FOREX", 1),
        ("JPY", "日幣 JPY", "FX:USDJPY:FOREX", 2),
        ("CNY", "人民幣 CNY", "FX:USDCNY:FOREX", 4),
    ]
    by_code: dict[str, dict[str, float]] = {c: {} for c, _, _, _ in meta}

    for row in twd_rows or []:
        d = str(row.get("date") or "")[:10]
        sb, ss = to_num(row.get("spot_buy")), to_num(row.get("spot_sell"))
        cb, cs = to_num(row.get("cash_buy")), to_num(row.get("cash_sell"))
        rate = None
        if sb and ss and sb > 0 and ss > 0:
            rate = (sb + ss) / 2.0
        elif cb and cs and cb > 0 and cs > 0:
            rate = (cb + cs) / 2.0
        if d and rate:
            by_code["TWD"][d] = float(rate)

    rates_map = (frankfurter_payload or {}).get("rates") or {}
    for d, obj in rates_map.items():
        if not isinstance(obj, dict):
            continue
        iso = str(d)[:10]
        for code in ("KRW", "JPY", "CNY"):
            v = to_num(obj.get(code))
            if iso and v and v > 0:
                by_code[code][iso] = float(v)

    # 若 CNYES 即時匯率存在，補入/更新最新交易日
    all_hist_dates = sorted({d for m in by_code.values() for d in m})
    latest_date = all_hist_dates[-1] if all_hist_dates else date.today().isoformat()
    if live_quotes:
        for code, _, cnyes_k, _ in meta:
            q = live_quotes.get(cnyes_k) or {}
            if q.get("close") and float(q["close"]) > 0:
                ts = q.get("ts")
                q_date = latest_date
                if isinstance(ts, (int, float)) and ts > 1e8:
                    try:
                        q_date = datetime.fromtimestamp(float(ts)).date().isoformat()
                    except Exception:
                        pass
                if not by_code[code] or q_date >= max(by_code[code]):
                    by_code[code][q_date] = float(q["close"])

    union_dates = sorted({d for m in by_code.values() for d in m})[-30:]
    currencies: list[dict[str, Any]] = []
    for code, label, _, digits in meta:
        pts_map = by_code[code]
        ordered_dates = [d for d in union_dates if d in pts_map]
        if not ordered_dates:
            currencies.append({
                "code": code,
                "label": label,
                "digits": digits,
                "latest": None,
                "chg_1d_pct": None,
                "chg_30d_pct": None,
                "trend_label": "無資料",
                "series": [],
            })
            continue
        base_rate = pts_map[ordered_dates[0]]
        series = []
        for d in ordered_dates:
            r_val = pts_map[d]
            pct0 = round(((r_val - base_rate) / base_rate) * 100.0, 2) if base_rate > 0 else 0.0
            series.append({"date": d, "rate": round(r_val, digits), "pct_from_start": pct0})
        latest_r = series[-1]["rate"]
        chg_1d = round(((pts_map[ordered_dates[-1]] - pts_map[ordered_dates[-2]]) / pts_map[ordered_dates[-2]]) * 100.0, 2) if len(ordered_dates) >= 2 else 0.0
        chg_30 = series[-1]["pct_from_start"]
        if chg_30 >= 0.1:
            t_lbl = "亞幣貶值"
        elif chg_30 <= -0.1:
            t_lbl = "亞幣升值"
        else:
            t_lbl = "區間盤整"
        currencies.append({
            "code": code,
            "label": label,
            "digits": digits,
            "latest": latest_r,
            "chg_1d_pct": chg_1d,
            "chg_30d_pct": chg_30,
            "trend_label": t_lbl,
            "series": series,
        })

    return {
        "dates": union_dates,
        "currencies": currencies,
    }


# ─────────────────────────── 非同步抓取與聚合 ───────────────────────────

async def fetch_twse_index_history(months: int = 10) -> list[dict[str, Any]]:
    """從證交所 `FMTQIK` 平行抓最近幾個月的加權指數日收盤序列（快取 30 分鐘）。"""
    key = f"market_hub:fmtqik:{months}"
    cached = mem_get(key)
    if cached is not None:
        return cached

    today = date.today()
    month_starts: list[str] = []
    y, m = today.year, today.month
    for _ in range(max(1, months)):
        month_starts.append(f"{y:04d}{m:02d}01")
        m -= 1
        if m == 0:
            y, m = y - 1, 12

    bars_by_date: dict[str, dict[str, Any]] = {}
    try:
        async with httpx.AsyncClient(timeout=12, verify=False, headers=_HEADERS) as client:
            async def _one(ds: str):
                try:
                    resp = await client.get(TWSE_FMTQIK_URL, params={"response": "json", "date": ds})
                    if resp.status_code == 200:
                        return parse_twse_fmtqik(resp.json())
                except Exception as exc:
                    logger.debug("TWSE FMTQIK skip %s: %s", ds, exc)
                return []

            results = await asyncio.gather(*[_one(ds) for ds in month_starts])
            for chunk in results:
                for row in chunk:
                    bars_by_date[row["date"]] = row
    except Exception as exc:
        logger.warning("fetch_twse_index_history failed: %s", exc)

    bars = [bars_by_date[d] for d in sorted(bars_by_date)]
    if bars:
        mem_set(key, bars, ttl_seconds=1800)
    return bars


async def fetch_twse_ohlc_history(months: int = 10) -> dict[str, dict[str, Any]]:
    """從證交所 `MI_5MINS_HIST` 平行抓最近幾個月的加權指數開高低收（快取 30 分鐘）。"""
    key = f"market_hub:mi5mins:{months}"
    cached = mem_get(key)
    if cached is not None:
        return cached

    today = date.today()
    month_starts: list[str] = []
    y, m = today.year, today.month
    for _ in range(max(1, months)):
        month_starts.append(f"{y:04d}{m:02d}01")
        m -= 1
        if m == 0:
            y, m = y - 1, 12

    by_date: dict[str, dict[str, Any]] = {}
    try:
        async with httpx.AsyncClient(timeout=12, verify=False, headers=_HEADERS) as client:
            async def _one(ds: str):
                try:
                    resp = await client.get(TWSE_MI_5MINS_HIST_URL, params={"response": "json", "date": ds})
                    if resp.status_code == 200:
                        return parse_twse_mi_5mins_hist(resp.json())
                except Exception as exc:
                    logger.debug("TWSE MI_5MINS_HIST skip %s: %s", ds, exc)
                return []

            results = await asyncio.gather(*[_one(ds) for ds in month_starts])
            for chunk in results:
                for row in chunk:
                    by_date[row["date"]] = row
    except Exception as exc:
        logger.warning("fetch_twse_ohlc_history failed: %s", exc)

    if by_date:
        mem_set(key, by_date, ttl_seconds=1800)
    return by_date


async def fetch_twse_spot_5d(trading_dates: list[str]) -> dict[str, Any]:
    """平行抓取近 5 個交易日 `BFI82U` 三大法人現貨買賣超（億）。"""
    key = f"market_hub:bfi82u:{','.join(trading_dates[-5:])}"
    cached = mem_get(key)
    if cached is not None:
        return cached

    dates = trading_dates[-5:]
    if not dates:
        return {"days": [], "sum_5d": None}

    days: list[dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(timeout=12, verify=False, headers=_HEADERS) as client:
            async def _one(iso_d: str):
                ymd = iso_d.replace("-", "")
                try:
                    resp = await client.get(TWSE_BFI82U_URL, params={"response": "json", "dayDate": ymd})
                    if resp.status_code == 200:
                        return parse_twse_bfi82u(iso_d, resp.json())
                except Exception as exc:
                    logger.debug("TWSE BFI82U skip %s: %s", iso_d, exc)
                return None

            res = await asyncio.gather(*[_one(d) for d in dates])
            days = [r for r in res if r is not None]
    except Exception as exc:
        logger.warning("fetch_twse_spot_5d failed: %s", exc)

    days.sort(key=lambda r: r["date"])
    sum_5d = None
    if days:
        sum_5d = {
            "foreign_yi": round(sum(d["foreign_yi"] for d in days), 2),
            "trust_yi": round(sum(d["trust_yi"] for d in days), 2),
            "dealer_yi": round(sum(d["dealer_yi"] for d in days), 2),
            "total_yi": round(sum(d["total_yi"] for d in days), 2),
        }
        mem_set(key, {"days": days, "sum_5d": sum_5d}, ttl_seconds=1800)
    return {"days": days, "sum_5d": sum_5d}


async def fetch_exdiv_three_months(today: Optional[date] = None) -> list[dict[str, Any]]:
    """抓取「上月／本月／次月」三個月上市櫃除權息紀錄與預告（快取 30 分鐘）。"""
    ref_day = today or date.today()
    key = f"market_hub:exdiv3m:{ref_day.year:04d}-{ref_day.month:02d}"
    cached = mem_get(key)
    if cached is not None:
        return cached

    prev_y, prev_m = _shift_month(ref_day.year, ref_day.month, -1)
    next_y, next_m = _shift_month(ref_day.year, ref_day.month, 1)
    prev_start = date(prev_y, prev_m, 1)
    next_end = date(next_y, next_m, calendar.monthrange(next_y, next_m)[1])

    merged: dict[tuple[str, str], dict[str, Any]] = {}

    def _put(rows: list[dict[str, Any]]):
        for r in rows or []:
            k = (str(r.get("date") or ""), str(r.get("symbol") or ""))
            if k[0] and k[1] and k not in merged:
                merged[k] = r

    async with httpx.AsyncClient(timeout=12, verify=False, headers=_HEADERS) as client:
        async def _twt49u():
            try:
                resp = await client.get(
                    TWSE_TWT49U_URL,
                    params={
                        "startDate": prev_start.strftime("%Y%m%d"),
                        "endDate": ref_day.strftime("%Y%m%d"),
                        "response": "json",
                    },
                )
                if resp.status_code == 200:
                    return parse_twse_twt49u(resp.json())
            except Exception as exc:
                logger.debug("TWSE TWT49U skip: %s", exc)
            return []

        async def _pre(url: str, market: str):
            try:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, list):
                        return parse_twse_exdiv(
                            data,
                            ref_day,
                            market=market,
                            start_date=prev_start,
                            end_date=next_end,
                        )
            except Exception as exc:
                logger.debug("%s exdiv 3m skip: %s", market, exc)
            return []

        hist_rows, twse_pre, tpex_pre = await asyncio.gather(
            _twt49u(),
            _pre(TWSE_TWT48U_URL, "TWSE"),
            _pre(TPEX_EXDIV_URL, "TPEx"),
        )
        _put(hist_rows)
        _put(twse_pre)
        _put(tpex_pre)

    items = sorted(merged.values(), key=lambda r: (r["date"], r["symbol"]))
    mem_set(key, items, ttl_seconds=1800)
    return items


async def fetch_futures_5d() -> dict[str, Any]:
    key = "market_hub:futures_5d"
    cached = mem_get(key)
    if cached is not None:
        return cached
    end = date.today()
    start = end - timedelta(days=25)
    try:
        df = await FinMindClient().get_futures_institutional("TX", start.isoformat(), end.isoformat())
        res = summarize_futures_5d(df)
        if res["days"]:
            mem_set(key, res, ttl_seconds=1800)
        return res
    except Exception as exc:
        logger.warning("fetch_futures_5d skipped: %s", exc)
        return {"days": [], "latest": None}


async def fetch_margin_5d() -> dict[str, Any]:
    key = "market_hub:margin_5d"
    cached = mem_get(key)
    if cached is not None:
        return cached
    end = date.today()
    start = end - timedelta(days=25)
    try:
        df = await FinMindClient().get_total_margin(start.isoformat(), end.isoformat())
        if df is None or df.empty or "name" not in df.columns:
            return {"days": [], "latest": None}
        mdf = df[df["name"] == "MarginPurchaseMoney"].sort_values("date")
        if mdf.empty:
            return {"days": [], "latest": None}
        rows: list[dict[str, Any]] = []
        for _, r in mdf.tail(6).iterrows():
            val = float(r.get("TodayBalance", 0)) / 1e8
            rows.append({"date": str(r["date"])[:10], "balance_yi": round(val, 1)})
        for i in range(len(rows)):
            if i > 0:
                chg_yi = round(rows[i]["balance_yi"] - rows[i - 1]["balance_yi"], 2)
                prev_bal = rows[i - 1]["balance_yi"]
                chg_pct = round((chg_yi / prev_bal) * 100.0, 2) if prev_bal > 0 else None
            else:
                chg_yi = None
                chg_pct = None
            rows[i]["chg_yi"] = chg_yi
            rows[i]["chg_pct"] = chg_pct
        last5 = rows[-5:]
        latest = dict(last5[-1]) if last5 else None
        if latest and len(rows) >= 2:
            base_bal = rows[0]["balance_yi"]
            latest["chg_5d_yi"] = round(last5[-1]["balance_yi"] - base_bal, 2)
            latest["chg_5d_pct"] = round(((last5[-1]["balance_yi"] - base_bal) / base_bal) * 100.0, 2) if base_bal > 0 else None
        res = {"days": last5, "latest": latest}
        mem_set(key, res, ttl_seconds=1800)
        return res
    except Exception as exc:
        logger.warning("fetch_margin_5d skipped: %s", exc)
        return {"days": [], "latest": None}


async def fetch_market_news() -> list[dict[str, Any]]:
    key = "market_hub:news_v3"
    cached = mem_get(key)
    if cached is not None:
        return cached
    try:
        from .social_buzz import _fetch_google_news_rss
        raw_articles = await _fetch_google_news_rss("台股 大盤 外資 when:7d", limit=30)
        if len(raw_articles) < 4:
            raw_articles = await _fetch_google_news_rss("台股 大盤 when:30d", limit=30)
        cutoff = (date.today() - timedelta(days=14)).isoformat()
        fresh = [a for a in raw_articles if (a.get("published") or "") >= cutoff]
        pool = fresh if fresh else raw_articles
        pool.sort(key=lambda a: str(a.get("published") or ""), reverse=True)
        articles: list[dict[str, Any]] = []
        for art in pool[:14]:
            sent, sent_lbl = classify_news_sentiment(art.get("title", ""))
            articles.append({**art, "sentiment": sent, "sentiment_label": sent_lbl})
        if articles:
            mem_set(key, articles, ttl_seconds=1200)
        return articles
    except Exception as exc:
        logger.warning("fetch_market_news skipped: %s", exc)
        return []


def parse_yahoo_chart_quote(payload: dict[str, Any], symbol: str, label: str) -> dict[str, Any]:
    """解析 Yahoo Finance v8 chart JSON 取得最新收盤價與單日漲跌幅。"""
    try:
        result = ((payload or {}).get("chart") or {}).get("result") or []
        if not result:
            return {"symbol": symbol, "label": label, "close": None, "change_pct": None}
        node = result[0]
        raw_closes = (((node.get("indicators") or {}).get("quote") or [{}])[0]).get("close") or []
        closes = [float(c) for c in raw_closes if c is not None and not math.isnan(float(c))]
        if len(closes) >= 2:
            c_now, c_prev = closes[-1], closes[-2]
            pct = round(((c_now - c_prev) / c_prev) * 100.0, 2) if c_prev > 0 else 0.0
            return {"symbol": symbol, "label": label, "close": round(c_now, 2), "change_pct": pct}
        if len(closes) == 1:
            meta_prev = (node.get("meta") or {}).get("previousClose")
            c_now = closes[-1]
            pct = round(((c_now - float(meta_prev)) / float(meta_prev)) * 100.0, 2) if meta_prev and float(meta_prev) > 0 else None
            return {"symbol": symbol, "label": label, "close": round(c_now, 2), "change_pct": pct}
    except Exception:
        pass
    return {"symbol": symbol, "label": label, "close": None, "change_pct": None}


async def _fetch_cnyes_batch(client: httpx.AsyncClient, codes: list[str]) -> dict[str, dict[str, Any]]:
    if not codes:
        return {}
    try:
        resp = await client.get(f"{CNYES_QUOTE_URL}/{','.join(codes)}")
        if resp.status_code == 200:
            parsed = parse_cnyes_quotes(resp.json())
            if parsed:
                return parsed
    except Exception as exc:
        logger.debug("CNYES batch skip %s: %s", codes, exc)

    # 若混入無效代碼導致整批 4002，改逐一請求讓有效代碼正常回傳
    out: dict[str, dict[str, Any]] = {}
    for c in codes:
        try:
            r = await client.get(f"{CNYES_QUOTE_URL}/{quote(c, safe=':')}")
            if r.status_code == 200:
                out.update(parse_cnyes_quotes(r.json()))
        except Exception:
            continue
    return out


async def _fetch_txf_night_finmind() -> Optional[dict[str, Any]]:
    end = date.today()
    start = end - timedelta(days=14)
    try:
        df = await FinMindClient()._fetch("TaiwanFuturesDaily", {
            "data_id": "TX",
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
        })
        if df is None or df.empty or "trading_session" not in df.columns:
            return None
        am = df[
            (df["trading_session"] == "after_market")
            & (~df["contract_date"].astype(str).str.contains("/", na=False))
            & (pd.to_numeric(df["close"], errors="coerce") > 0)
        ].copy()
        if am.empty:
            return None
        am["volume_num"] = pd.to_numeric(am.get("volume"), errors="coerce").fillna(0)
        am = am.sort_values(["date", "volume_num"], ascending=[True, True])
        last = am.iloc[-1]
        close_v = round(float(last["close"]), 2)
        pct_v = to_num(last.get("spread_per"))
        return {
            "symbol": "TXF_NIGHT",
            "label": "台指期夜盤",
            "close": close_v,
            "change_pct": round(float(pct_v), 2) if pct_v is not None else None,
        }
    except Exception as exc:
        logger.debug("FinMind TX after_market skip: %s", exc)
        return None


async def fetch_us_pulse() -> list[dict[str, Any]]:
    """前夜美股與台指期夜盤（改用鉅亨網＋CBOE 官方 CSV，避開 VPS Yahoo 429 封鎖）。"""
    key = "market_hub:us_pulse_v2"
    cached = mem_get(key)
    if cached is not None:
        return cached

    cnyes_targets = [
        ("TWF:TXF:FUTURES", "TXF_NIGHT", "台指期夜盤"),
        ("GI:SOX:INDEX", "^SOX", "費城半導體"),
        ("GI:IXIC:INDEX", "^IXIC", "那斯達克"),
        ("GI:DJI:INDEX", "^DJI", "道瓊指數"),
    ]
    cnyes_codes = [c for c, _, _ in cnyes_targets] + ["USS:VIXY:STOCK"]

    async def _cnyes_task():
        async with httpx.AsyncClient(timeout=8, verify=False, headers=_HEADERS) as client:
            return await _fetch_cnyes_batch(client, cnyes_codes)

    async def _vix_task():
        try:
            async with httpx.AsyncClient(timeout=8, verify=False, headers=_HEADERS, follow_redirects=True) as client:
                r = await client.get(CBOE_VIX_CSV_URL)
                if r.status_code == 200:
                    return parse_cboe_vix_csv(r.text)
        except Exception as exc:
            logger.debug("CBOE VIX CSV skip: %s", exc)
        return None

    quotes_map, vix_item = await asyncio.gather(_cnyes_task(), _vix_task())

    items: list[dict[str, Any]] = []
    for c_code, sym, label in cnyes_targets:
        q = quotes_map.get(c_code)
        if q and q.get("close") is not None:
            items.append({
                "symbol": sym,
                "label": label,
                "close": round(float(q["close"]), 2),
                "change_pct": q.get("change_pct"),
            })
        elif sym == "TXF_NIGHT":
            fm_tx = await _fetch_txf_night_finmind()
            items.append(fm_tx or {"symbol": sym, "label": label, "close": None, "change_pct": None})
        else:
            items.append({"symbol": sym, "label": label, "close": None, "change_pct": None})

    if vix_item:
        items.append(vix_item)
    else:
        vixy = quotes_map.get("USS:VIXY:STOCK")
        if vixy and vixy.get("close") is not None:
            items.append({"symbol": "VIXY", "label": "VIXY 波動ETF", "close": round(float(vixy["close"]), 2), "change_pct": vixy.get("change_pct")})
        else:
            items.append({"symbol": "^VIX", "label": "VIX 恐慌", "close": None, "change_pct": None})

    if any(it.get("close") is not None for it in items):
        mem_set(key, items, ttl_seconds=900)
    return items


def normalize_adr_symbols(symbols: Optional[list[str]]) -> list[str]:
    clean: list[str] = []
    seen: set[str] = set()
    for raw in symbols or DEFAULT_ADR_SYMBOLS:
        s = str(raw or "").strip().upper()
        if not s or not re.fullmatch(r"[A-Z0-9.-]{1,10}", s) or s in seen:
            continue
        seen.add(s)
        clean.append(s)
        if len(clean) >= 12:
            break
    return clean or list(DEFAULT_ADR_SYMBOLS)


async def fetch_adr_quotes(symbols: Optional[list[str]] = None) -> list[dict[str, Any]]:
    """抓取台股 ADR／美股自選報價（透過鉅亨網 US 報價 API）。"""
    clean = normalize_adr_symbols(symbols)
    cache_key = f"market_hub:adr:{','.join(clean)}"
    cached = mem_get(cache_key)
    if cached is not None:
        return cached

    cnyes_codes = [f"USS:{s}:STOCK" for s in clean]
    quotes_map: dict[str, dict[str, Any]] = {}
    try:
        async with httpx.AsyncClient(timeout=8, verify=False, headers=_HEADERS) as client:
            quotes_map = await _fetch_cnyes_batch(client, cnyes_codes)
    except Exception as exc:
        logger.debug("fetch_adr_quotes skip: %s", exc)

    out: list[dict[str, Any]] = []
    for sym in clean:
        q = quotes_map.get(f"USS:{sym}:STOCK")
        lbl = _ADR_NAME_MAP.get(sym) or (q.get("name") if q and q.get("name") else f"{sym} ADR")
        out.append({
            "symbol": sym,
            "label": lbl,
            "close": round(float(q["close"]), 2) if q and q.get("close") is not None else None,
            "change_pct": q.get("change_pct") if q else None,
        })

    if any(r.get("close") is not None for r in out):
        mem_set(cache_key, out, ttl_seconds=900)
    return out


async def fetch_fx_30d() -> dict[str, Any]:
    """抓取近一個月 台幣／韓幣／日幣／人民幣 對美元匯率走勢。"""
    cache_key = "market_hub:fx_30d"
    cached = mem_get(cache_key)
    if cached is not None:
        return cached

    end_d = date.today()
    start_d = end_d - timedelta(days=36)
    s_iso = start_d.isoformat()
    e_iso = end_d.isoformat()

    async def _twd_task():
        try:
            df = await FinMindClient()._fetch("TaiwanExchangeRate", {
                "data_id": "USD",
                "start_date": s_iso,
                "end_date": e_iso,
            })
            if df is not None and not df.empty:
                return df.to_dict("records")
        except Exception as exc:
            logger.debug("FinMind FX skip: %s", exc)
        return []

    async def _frankfurter_task():
        try:
            async with httpx.AsyncClient(timeout=10, verify=False, headers=_HEADERS) as client:
                r = await client.get(f"{FRANKFURTER_URL}/{s_iso}..{e_iso}", params={"base": "USD", "symbols": "KRW,JPY,CNY"})
                if r.status_code == 200:
                    return r.json()
        except Exception as exc:
            logger.debug("Frankfurter FX skip: %s", exc)
        return None

    async def _live_fx_task():
        try:
            async with httpx.AsyncClient(timeout=8, verify=False, headers=_HEADERS) as client:
                return await _fetch_cnyes_batch(
                    client,
                    ["FX:USDTWD:FOREX", "FX:USDKRW:FOREX", "FX:USDJPY:FOREX", "FX:USDCNY:FOREX"],
                )
        except Exception:
            return {}

    twd_rows, ff_payload, live_fx = await asyncio.gather(_twd_task(), _frankfurter_task(), _live_fx_task())
    res = build_fx_series(twd_rows, ff_payload, live_fx)
    if any(c.get("series") for c in res.get("currencies") or []):
        mem_set(cache_key, res, ttl_seconds=1800)
    return res


async def fetch_sector_top_bottom() -> dict[str, Any]:
    key = "market_hub:sectors"
    cached = mem_get(key)
    if cached is not None:
        return cached
    try:
        from .sector_rotation import get_daily_heatmap
        hm = await get_daily_heatmap(universe="twse")
        items = sorted(hm.get("items") or [], key=lambda x: -float(x.get("pct_change") or 0.0))
        res = {
            "date": hm.get("date"),
            "top": items[:3],
            "bottom": list(reversed(items[-3:])) if len(items) >= 3 else [],
        }
        if items:
            mem_set(key, res, ttl_seconds=1800)
        return res
    except Exception as exc:
        logger.debug("fetch_sector_top_bottom skipped: %s", exc)
        return {"date": None, "top": [], "bottom": []}


async def get_market_hub_overview(force: bool = False) -> dict[str, Any]:
    """大盤一頁通完整即時聚合資料。"""
    cache_key = "market_hub:overview_v3"
    if not force:
        cached = mem_get(cache_key)
        if cached is not None:
            return cached

    from .ignition_desk import fetch_market_bar
    from .market_lights import build_market_lights

    # 1. 先平行取得加權日收盤與日 OHLC 序列，取出最近 5 個交易日查 BFI82U
    bars, ohlc_map = await asyncio.gather(
        fetch_twse_index_history(months=10),
        fetch_twse_ohlc_history(months=10),
    )
    trading_dates = [b["date"] for b in bars[-5:]]
    taiex_levels = compute_index_levels(bars, ohlc_map)
    kline = build_index_kline(bars, ohlc_map, tail_days=200)

    async def _safe_lights():
        try:
            return await build_market_lights()
        except Exception as exc:
            logger.debug("build_market_lights fallback: %s", exc)
            return None

    (
        market_bar,
        spot_5d,
        futures_5d,
        margin_5d,
        exdiv_3m,
        news,
        us_pulse,
        adr_quotes,
        sectors,
        lights,
        fx_30d,
    ) = await asyncio.gather(
        fetch_market_bar(),
        fetch_twse_spot_5d(trading_dates),
        fetch_futures_5d(),
        fetch_margin_5d(),
        fetch_exdiv_three_months(),
        fetch_market_news(),
        fetch_us_pulse(),
        fetch_adr_quotes(DEFAULT_ADR_SYMBOLS),
        fetch_sector_top_bottom(),
        _safe_lights(),
        fetch_fx_30d(),
    )

    today = date.today()
    future_end = (today + timedelta(days=30)).isoformat()
    future_exdiv = [ex for ex in exdiv_3m if today.isoformat() <= str(ex.get("date") or "") <= future_end]
    calendar_30d = build_upcoming_calendar(today, future_exdiv, horizon_days=30)
    calendar_months = build_three_month_calendar(today, exdiv_3m)

    # 若 market_bar 的 taiex 缺少數字而 TWSE FMTQIK 成功抓到，補上最新收盤
    taiex_quote = dict(market_bar.get("taiex") or {"label": "加權", "symbol": "TAIEX"})
    if taiex_quote.get("close") is None and taiex_levels.get("close") is not None:
        taiex_quote["close"] = taiex_levels["close"]
        taiex_quote["change_pct"] = taiex_levels["change_pct"]

    res = {
        "as_of": taiex_levels.get("as_of") or today.isoformat(),
        "market": {**market_bar, "taiex": taiex_quote},
        "lights": lights,
        "levels": taiex_levels,
        "kline": kline,
        "spot_5d": spot_5d,
        "futures_5d": futures_5d,
        "margin_5d": margin_5d,
        "calendar_30d": calendar_30d,
        "calendar_months": calendar_months,
        "news": news,
        "us_pulse": us_pulse,
        "adr_quotes": adr_quotes,
        "adr_presets": DEFAULT_ADR_PRESETS,
        "sectors": sectors,
        "fx_30d": fx_30d,
    }
    mem_set(cache_key, res, ttl_seconds=900)
    return res


async def summarize_market_news_ai(articles: list[dict[str, Any]]) -> dict[str, Any]:
    """選按式大盤新聞百字重點整理。"""
    from ..llm import llm_complete

    lines = []
    for a in (articles or [])[:12]:
        t = str(a.get("title") or "").strip()
        if t:
            d = str(a.get("published") or a.get("date") or "").strip()
            lines.append(f"- {t}" + (f" ({d})" if d else ""))
    if not lines:
        return {"summary": "目前無新聞標題可供整理。"}

    sys_prompt = (
        "你是台股總經與盤後助理。只根據使用者提供的大盤新聞標題清單整理重點，"
        "不得杜撰未提及的數字或事件。請用臺灣繁體中文、務實精簡，限制 150 字內分 3 點說明："
        "1.今日焦點 2.外資/期貨/總經風向 3.需留意風險。"
    )
    text = await llm_complete(sys_prompt, "\n".join(lines), max_tokens=450, temperature=0.2)
    return {"summary": text}
