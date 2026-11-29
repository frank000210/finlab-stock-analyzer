"""大盤一頁通（Market Hub）後端聚合引擎。

優先使用免費官方來源（0 消耗 FinMind 額度）：
- TWSE `FMTQIK`：加權指數日行情與成交金額 → 算 MA20 / MA60 / MA200 與 20/60 日支撐壓力點
- TWSE `BFI82U`：三大法人近 5 交易日現貨買賣超（億）
- TWSE `TWT48U_ALL`：未來 30 天上市除權息預告
- 複用 `event_desk`、`market_lights`、`sector_rotation`、`social_buzz`、`FinMindClient`（TX 期貨／全市場融資）
"""

from __future__ import annotations

import asyncio
import logging
import math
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
TWSE_BFI82U_URL = "https://www.twse.com.tw/rwd/zh/fund/BFI82U"
TWSE_TWT48U_URL = "https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL"
TPEX_EXDIV_URL = "https://www.tpex.org.tw/openapi/v1/tpex_mainboard_exright_preannounce"

_HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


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
) -> list[dict[str, Any]]:
    """證交所 `TWT48U_ALL` / 櫃買除權息預告 → 過濾未來 horizon_days 天。"""
    end = today + timedelta(days=horizon_days)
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
        if not (today <= d_obj <= end):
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


def compute_index_levels(bars: list[dict[str, Any]]) -> dict[str, Any]:
    """依大盤日收盤序列算出均線與 20/60 日支撐壓力階梯。"""
    if not bars:
        return {"close": None, "levels": []}
    s = pd.Series([float(b["close"]) for b in bars], dtype=float)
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

    w20 = s.tail(min(20, len(s)))
    w60 = s.tail(min(60, len(s)))
    sup_20 = round(float(w20.min()), 2)
    res_20 = round(float(w20.max()), 2)
    sup_60 = round(float(w60.min()), 2)
    res_60 = round(float(w60.max()), 2)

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


async def fetch_twse_exdiv_30d(horizon_days: int = 30) -> list[dict[str, Any]]:
    """抓取未來 30 天上市／上櫃除權息預告表（快取 30 分鐘）。"""
    key = f"market_hub:exdiv:{horizon_days}"
    cached = mem_get(key)
    if cached is not None:
        return cached

    today = date.today()
    items: list[dict[str, Any]] = []
    async with httpx.AsyncClient(timeout=12, verify=False, headers=_HEADERS) as client:
        for market, url in (("TWSE", TWSE_TWT48U_URL), ("TPEx", TPEX_EXDIV_URL)):
            try:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, list):
                        items.extend(parse_twse_exdiv(data, today, horizon_days=horizon_days, market=market))
            except Exception as exc:
                logger.debug("%s exdiv skip: %s", market, exc)

    items.sort(key=lambda r: (r["date"], r["symbol"]))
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
            rows[i]["chg_yi"] = round(rows[i]["balance_yi"] - rows[i - 1]["balance_yi"], 2) if i > 0 else None
        last5 = rows[-5:]
        latest = dict(last5[-1]) if last5 else None
        if latest and len(rows) >= 2:
            latest["chg_5d_yi"] = round(last5[-1]["balance_yi"] - rows[0]["balance_yi"], 2)
        res = {"days": last5, "latest": latest}
        mem_set(key, res, ttl_seconds=1800)
        return res
    except Exception as exc:
        logger.warning("fetch_margin_5d skipped: %s", exc)
        return {"days": [], "latest": None}


async def fetch_market_news() -> list[dict[str, Any]]:
    key = "market_hub:news"
    cached = mem_get(key)
    if cached is not None:
        return cached
    try:
        from .social_buzz import _fetch_google_news_rss
        articles = await _fetch_google_news_rss("台股 大盤 外資 台指期", limit=12)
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


async def fetch_us_pulse() -> list[dict[str, Any]]:
    key = "market_hub:us_pulse"
    cached = mem_get(key)
    if cached is not None:
        return cached
    symbols = [
        ("^SOX", "費城半導體"),
        ("^IXIC", "那斯達克"),
        ("^VIX", "VIX 恐慌"),
        ("TSM", "台積電 ADR"),
    ]
    end = date.today()
    start = end - timedelta(days=12)
    results: dict[str, dict[str, Any]] = {}

    async with httpx.AsyncClient(timeout=8, verify=False, headers=_HEADERS) as client:
        for sym, label in symbols:
            item = {"symbol": sym, "label": label, "close": None, "change_pct": None}
            for host in ("query1.finance.yahoo.com", "query2.finance.yahoo.com"):
                try:
                    url = f"https://{host}/v8/finance/chart/{quote(sym)}?range=10d&interval=1d"
                    resp = await client.get(url)
                    if resp.status_code == 200:
                        parsed = parse_yahoo_chart_quote(resp.json(), sym, label)
                        if parsed.get("close") is not None:
                            item = parsed
                            break
                except Exception:
                    continue
            results[sym] = item

    # 若直連 v8 chart 失敗，才循序透過 StockPriceCrawler 備援（避免 yf.download 並發競爭）
    for sym, label in symbols:
        if results[sym]["close"] is not None:
            continue
        try:
            df = await StockPriceCrawler().get_price(sym, start.isoformat(), end.isoformat(), "1d")
            if df is not None and len(df) >= 2:
                df = df.sort_values("date")
                c_now = float(df["close"].iloc[-1])
                c_prev = float(df["close"].iloc[-2])
                pct = round(((c_now - c_prev) / c_prev) * 100.0, 2) if c_prev > 0 else 0.0
                results[sym] = {"symbol": sym, "label": label, "close": round(c_now, 2), "change_pct": pct}
        except Exception as exc:
            logger.debug("fetch_us_pulse fallback skip %s: %s", sym, exc)

    res = [results[sym] for sym, _ in symbols]
    if any(item["close"] is not None for item in res):
        mem_set(key, res, ttl_seconds=1800)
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
    cache_key = "market_hub:overview"
    if not force:
        cached = mem_get(cache_key)
        if cached is not None:
            return cached

    from .ignition_desk import fetch_market_bar
    from .market_lights import build_market_lights

    # 1. 先取得加權日線序列，取出最近 5 個交易日查 BFI82U
    bars = await fetch_twse_index_history(months=10)
    trading_dates = [b["date"] for b in bars[-5:]]
    taiex_levels = compute_index_levels(bars)

    async def _safe_lights():
        try:
            return await build_market_lights()
        except Exception as exc:
            logger.debug("build_market_lights fallback: %s", exc)
            return None

    market_bar, spot_5d, futures_5d, margin_5d, exdiv_items, news, us_pulse, sectors, lights = await asyncio.gather(
        fetch_market_bar(),
        fetch_twse_spot_5d(trading_dates),
        fetch_futures_5d(),
        fetch_margin_5d(),
        fetch_twse_exdiv_30d(horizon_days=30),
        fetch_market_news(),
        fetch_us_pulse(),
        fetch_sector_top_bottom(),
        _safe_lights(),
    )

    calendar_30d = build_upcoming_calendar(date.today(), exdiv_items, horizon_days=30)

    # 若 market_bar 的 taiex 缺少數字而 TWSE FMTQIK 成功抓到，補上最新收盤
    taiex_quote = dict(market_bar.get("taiex") or {"label": "加權", "symbol": "TAIEX"})
    if taiex_quote.get("close") is None and taiex_levels.get("close") is not None:
        taiex_quote["close"] = taiex_levels["close"]
        taiex_quote["change_pct"] = taiex_levels["change_pct"]

    res = {
        "as_of": taiex_levels.get("as_of") or date.today().isoformat(),
        "market": {**market_bar, "taiex": taiex_quote},
        "lights": lights,
        "levels": taiex_levels,
        "spot_5d": spot_5d,
        "futures_5d": futures_5d,
        "margin_5d": margin_5d,
        "calendar_30d": calendar_30d,
        "news": news,
        "us_pulse": us_pulse,
        "sectors": sectors,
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
