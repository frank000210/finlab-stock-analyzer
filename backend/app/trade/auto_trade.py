"""AI 盤前條件單引擎與配置 A 硬風控持久化服務（第一期 SIMULATION 模擬版）。

設計重點：
1. 第一期全系統硬鎖定 `mode = "SIMULATION"`，拒絕任何實盤請求。
2. 三道硬風控：
   - 標的必須在白名單內（預設 `["0050", "3041", "2498"]`），否則拋出 `AutoTradeValidationError`。
   - 單筆預估金額不得超過 `max_order_amount`（預設 `100,000`），且單日累計成交總額不得超過 `max_daily_amount`（預設 `300,000`）。
   - 所有買進條件單必須設定有效 `stop_loss_price`（預設以本地 `md_price` 計算 `2×ATR`），且必須嚴格低於 `trigger_price`。
3. AI 盤前提案僅讀取本地 MongoDB `md_price`（零消耗 FinMind 額度），無資料時使用內建安全基準備援。
4. 支援 MongoDB（`auto_trade_config` / `auto_trade_orders` / `auto_trade_audit`）與純記憶體降級模式（供單元測試無 DB 執行）。
"""

from __future__ import annotations

import copy
import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Optional
from uuid import uuid4

from ..analysis.hud_realtime import _BUILTIN_NAMES, compute_db_daily_stats

logger = logging.getLogger(__name__)

TAIPEI_TZ = timezone(timedelta(hours=8))
EXECUTION_MODE = "SIMULATION"
DEFAULT_WHITELIST: list[str] = ["0050", "3041", "2498"]
DEFAULT_INITIAL_CAPITAL = 1_000_000.0
DEFAULT_MAX_ORDER_AMOUNT = 100_000.0
DEFAULT_MAX_DAILY_AMOUNT = 300_000.0
HEARTBEAT_ONLINE_TTL_SEC = 60.0
RUNNER_ONLINE_TTL_SEC = 90.0

FEE_RATE = 0.001425
MIN_FEE_TWD = 20
STOCK_TAX_RATE = 0.003
ETF_TAX_RATE = 0.001

_SYMBOL_RE = re.compile(r"^[0-9A-Z]{4,6}$")

CONFIG_COLL = "auto_trade_config"
ORDERS_COLL = "auto_trade_orders"
AUDIT_COLL = "auto_trade_audit"
QUOTES_COLL = "auto_trade_live_quotes"

VALID_STATUSES = {"PENDING", "ARMED", "FILLED", "CLOSED", "REJECTED", "CANCELLED", "EXPIRED"}

BUILTIN_NAMES: dict[str, str] = {
    **_BUILTIN_NAMES,
    "0050": "元大台灣50",
    "3041": "揚智",
    "2498": "宏達電",
}

# 本地 md_price 尚未入庫該代號時的安全基準（不碰 FinMind）
BUILTIN_REF_STATS: dict[str, dict[str, float]] = {
    "0050": {"close": 195.5, "atr_14": 3.10, "ma20": 193.2},
    "3041": {"close": 28.4, "atr_14": 1.15, "ma20": 29.1},
    "2498": {"close": 46.8, "atr_14": 1.65, "ma20": 45.9},
}


class AutoTradeValidationError(ValueError):
    """違反硬風控或狀態機規則（API 層轉為 HTTP 400）。"""


class AutoTradeNotFoundError(LookupError):
    """找不到指定條件單（API 層轉為 HTTP 404）。"""


class AutoTradeConflictError(RuntimeError):
    """緊急煞車啟動中或狀態衝突（API 層轉為 HTTP 409）。"""


# ───────────────────────── 純記憶體降級儲存（測試 / 無 DB 時啟用） ─────────────────────────


class _InMemoryCursor:
    def __init__(self, docs: list[dict[str, Any]]):
        self._docs = list(docs)

    def sort(self, key: str, direction: int = -1):
        self._docs.sort(key=lambda d: str(d.get(key) or ""), reverse=(direction < 0))
        return self

    def limit(self, n: int):
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length: Optional[int] = None):
        if length is None:
            return list(self._docs)
        return self._docs[:length]


class _InMemoryCollection:
    def __init__(self):
        self.docs: list[dict[str, Any]] = []

    async def create_index(self, *args, **kwargs):
        return None

    async def find_one(self, query: dict[str, Any], projection: Optional[dict[str, int]] = None):
        for doc in self.docs:
            if _match_query(doc, query):
                return _project_doc(doc, projection)
        return None

    def find(self, query: Optional[dict[str, Any]] = None, projection: Optional[dict[str, int]] = None):
        query = query or {}
        matched = [_project_doc(doc, projection) for doc in self.docs if _match_query(doc, query)]
        return _InMemoryCursor(matched)

    async def insert_one(self, doc: dict[str, Any]):
        self.docs.append(copy.deepcopy(doc))

    async def update_one(self, query: dict[str, Any], update: dict[str, Any], upsert: bool = False):
        for idx, doc in enumerate(self.docs):
            if _match_query(doc, query):
                updated = copy.deepcopy(doc)
                for k, v in (update.get("$set") or {}).items():
                    updated[k] = copy.deepcopy(v)
                self.docs[idx] = updated
                return
        if upsert:
            new_doc = {k: copy.deepcopy(v) for k, v in query.items() if not isinstance(v, dict)}
            for k, v in (update.get("$set") or {}).items():
                new_doc[k] = copy.deepcopy(v)
            self.docs.append(new_doc)


def _match_query(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for k, v in query.items():
        val = doc.get(k)
        if isinstance(v, dict):
            if "$in" in v and val not in v["$in"]:
                return False
            if "$gte" in v and str(val or "") < str(v["$gte"]):
                return False
            if "$lte" in v and str(val or "") > str(v["$lte"]):
                return False
        elif val != v:
            return False
    return True


def _project_doc(doc: dict[str, Any], projection: Optional[dict[str, int]]) -> dict[str, Any]:
    copied = copy.deepcopy(doc)
    if projection and projection.get("_id") == 0:
        copied.pop("_id", None)
    return copied


class _InMemoryAutoTradeDb:
    def __init__(self):
        self.auto_trade_config = _InMemoryCollection()
        self.auto_trade_orders = _InMemoryCollection()
        self.auto_trade_audit = _InMemoryCollection()
        self.auto_trade_live_quotes = _InMemoryCollection()
        self.md_price = _InMemoryCollection()
        self.cache = _InMemoryCollection()

    def __getitem__(self, name: str):
        if not hasattr(self, name):
            setattr(self, name, _InMemoryCollection())
        return getattr(self, name)


_MEMORY_DB = _InMemoryAutoTradeDb()


def reset_memory_store() -> _InMemoryAutoTradeDb:
    """重置純記憶體儲存（供單元測試隔離）。"""
    global _MEMORY_DB
    _MEMORY_DB = _InMemoryAutoTradeDb()
    return _MEMORY_DB


async def _resolve_db(db=None):
    if db is not None:
        return db
    try:
        from ..db.mongodb import get_mongodb

        return await get_mongodb()
    except Exception as exc:
        logger.warning("auto_trade falling back to in-memory store: %s", exc)
        return _MEMORY_DB


# ───────────────────────── 時間與金額計算純函式 ─────────────────────────


def taipei_now() -> datetime:
    return datetime.now(TAIPEI_TZ)


def now_iso() -> str:
    return taipei_now().isoformat(timespec="seconds")


def today_str() -> str:
    return taipei_now().strftime("%Y-%m-%d")


def default_valid_until() -> str:
    dt = taipei_now()
    if dt.hour >= 14:
        dt = dt + timedelta(days=1)
    while dt.weekday() >= 5:
        dt = dt + timedelta(days=1)
    return dt.strftime("%Y-%m-%d 13:30")


def normalize_symbol(raw: Any) -> str:
    sym = str(raw or "").strip().upper()
    if not _SYMBOL_RE.match(sym):
        raise AutoTradeValidationError(f"股票代號格式不正確：{raw!r}（需為 4～6 碼英數字）")
    return sym


def normalize_whitelist(raw_list: Any) -> list[str]:
    if not isinstance(raw_list, (list, tuple)):
        raise AutoTradeValidationError("白名單必須為陣列格式")
    cleaned: list[str] = []
    for item in raw_list:
        s = str(item or "").strip().upper()
        if not s:
            continue
        sym = normalize_symbol(s)
        if sym not in cleaned:
            cleaned.append(sym)
    if not cleaned:
        raise AutoTradeValidationError("白名單至少需保留 1 檔股票代號")
    if len(cleaned) > 30:
        raise AutoTradeValidationError("第一期白名單上限為 30 檔")
    return cleaned


def is_etf_symbol(symbol: str) -> bool:
    return str(symbol or "").strip().startswith("00")


def calc_commission_fee(amount: float) -> int:
    """台股券商手續費：0.1425%，最低 NT$ 20。"""
    if amount <= 0:
        return 0
    return max(MIN_FEE_TWD, int(round(amount * FEE_RATE)))


def calc_securities_tax(symbol: str, amount: float) -> int:
    """台股證交稅（賣出課徵）：ETF 0.1%、一般個股 0.3%。"""
    if amount <= 0:
        return 0
    rate = ETF_TAX_RATE if is_etf_symbol(symbol) else STOCK_TAX_RATE
    return int(round(amount * rate))


def _default_config_doc() -> dict[str, Any]:
    return {
        "_id": "singleton",
        "mode": EXECUTION_MODE,
        "whitelist": list(DEFAULT_WHITELIST),
        "initial_capital": DEFAULT_INITIAL_CAPITAL,
        "max_order_amount": DEFAULT_MAX_ORDER_AMOUNT,
        "max_daily_amount": DEFAULT_MAX_DAILY_AMOUNT,
        "kill_switch": False,
        "executor_heartbeat": {
            "last_seen": None,
            "host": "",
            "broker_name": "SimBroker",
            "online": False,
            "last_note": "",
        },
        "runner_heartbeat": {
            "last_quote_push_at": None,
            "pushed_at": None,
            "quote_source": "",
            "runner_mode": EXECUTION_MODE,
            "market_open": False,
            "symbols_count": 0,
            "host": "",
            "is_online": False,
        },
        "updated_at": now_iso(),
    }


def _calc_age_seconds(ts_raw: Any, ref_dt: Optional[datetime] = None) -> Optional[int]:
    if not ts_raw:
        return None
    try:
        dt = datetime.fromisoformat(str(ts_raw))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TAIPEI_TZ)
        now_dt = ref_dt or taipei_now()
        return max(0, int(round((now_dt - dt).total_seconds())))
    except Exception:
        return None


def _is_heartbeat_online(hb: Optional[dict[str, Any]], ref_dt: Optional[datetime] = None) -> tuple[bool, Optional[int]]:
    if not isinstance(hb, dict) or not hb.get("last_seen"):
        return False, None
    age = _calc_age_seconds(hb.get("last_seen"), ref_dt=ref_dt)
    if age is None:
        return False, None
    return age <= HEARTBEAT_ONLINE_TTL_SEC, age


def _build_runner_status(
    rhb: Optional[dict[str, Any]],
    *,
    live_quotes_count: int = 0,
    ref_dt: Optional[datetime] = None,
) -> dict[str, Any]:
    data = dict(rhb or {})
    last_push = data.get("last_quote_push_at")
    age_sec = _calc_age_seconds(last_push, ref_dt=ref_dt)
    is_online = age_sec is not None and age_sec <= RUNNER_ONLINE_TTL_SEC
    return {
        "is_online": is_online,
        "seconds_ago": age_sec,
        "last_quote_push_at": last_push,
        "pushed_at": data.get("pushed_at") or last_push,
        "quote_source": str(data.get("quote_source") or ""),
        "runner_mode": str(data.get("runner_mode") or EXECUTION_MODE),
        "market_open": bool(data.get("market_open", False)),
        "symbols_count": int(data.get("symbols_count") or live_quotes_count),
        "host": str(data.get("host") or ""),
    }


def _extract_live_quote_price(lq: Optional[dict[str, Any]]) -> Optional[float]:
    """依序取台新即時報價之 last_price -> close_price -> reference_price（須大於 0）。"""
    if not isinstance(lq, dict):
        return None
    for key in ("last_price", "close_price", "reference_price"):
        val = _opt_float(lq.get(key))
        if val is not None and val > 0:
            return round(val, 2)
    return None


async def _load_live_quote_map(symbols: list[str], mongo) -> dict[str, dict[str, Any]]:
    clean = sorted({str(s or "").strip().upper() for s in symbols if str(s or "").strip()})
    if not clean:
        return {}
    try:
        docs = await mongo[QUOTES_COLL].find(
            {"symbol": {"$in": clean}},
            {"_id": 0},
        ).to_list(length=max(50, len(clean) * 2))
        return {
            str(d.get("symbol") or "").upper(): d
            for d in docs
            if d.get("symbol")
        }
    except Exception as exc:
        logger.debug("auto_trade live_quotes read skipped: %s", exc)
        return {}


async def _resolve_reference_price(symbol: str, mongo) -> Optional[float]:
    """取得標的最新參考現價：優先台新 live_quotes，完全無即時報價時才回退本地 md_price。"""
    sym = str(symbol or "").strip().upper()
    if not _SYMBOL_RE.match(sym):
        return None
    try:
        lq = await mongo[QUOTES_COLL].find_one({"symbol": sym}, {"_id": 0})
        live_p = _extract_live_quote_price(lq)
        if live_p is not None and live_p > 0:
            return live_p
    except Exception as exc:
        logger.debug("auto_trade _resolve_reference_price live_quotes skipped: %s", exc)

    try:
        docs = await (
            mongo.md_price.find({"symbol": sym}, {"_id": 0, "date": 1, "close": 1})
            .sort("date", -1)
            .limit(1)
            .to_list(length=1)
        )
        if docs:
            close_p = _opt_float(docs[0].get("close"))
            if close_p is not None and close_p > 0:
                return round(close_p, 2)
    except Exception as exc:
        logger.debug("auto_trade _resolve_reference_price md_price skipped: %s", exc)
    return None


def _validate_price_sanity(
    *,
    side: str,
    condition_op: str,
    trigger_price: float,
    stop_loss_price: Optional[float],
    take_profit_price: Optional[float],
    live_price: Optional[float] = None,
) -> None:
    """買單價格合理性與停損防呆校驗（核准、手動建單、AI 提案共用）。"""
    side_u = str(side or "").upper()
    if side_u != "BUY":
        return

    if stop_loss_price is None or float(stop_loss_price) <= 0:
        raise AutoTradeValidationError("買進條件單必須設定強制停損價（stop_loss_price > 0）")

    sl = float(stop_loss_price)
    tp = float(trigger_price)
    if sl >= tp:
        raise AutoTradeValidationError(
            f"停損價（{sl:.2f}）必須嚴格低於觸發買價（{tp:.2f}）"
        )
    if take_profit_price is not None and float(take_profit_price) <= tp:
        raise AutoTradeValidationError(
            f"停利價（{float(take_profit_price):.2f}）必須嚴格高於觸發買價（{tp:.2f}）"
        )

    if live_price is not None and float(live_price) > 0:
        lp = float(live_price)
        if sl >= lp:
            raise AutoTradeValidationError(
                f"風控攔截：停損價（{sl:.2f}）不可高於或等於最新現價（{lp:.2f}），否則成交瞬間會異常停損。"
            )
        if condition_op == "<=" and tp > lp:
            raise AutoTradeValidationError(
                f"風控攔截：低接買進（<=）觸發價（{tp:.2f}）不可高於最新現價（{lp:.2f}），否則開盤會立刻無條件市價成交。"
            )
        if condition_op == ">=" and tp > round(lp * 1.15, 4):
            raise AutoTradeValidationError(
                f"風控攔截：突破買進（>=）觸發價（{tp:.2f}）高於最新現價（{lp:.2f}）超過 15%，疑似過期價格，請重新確認。"
            )


def validate_order_risk(
    *,
    symbol: str,
    side: str,
    condition_op: str,
    trigger_price: float,
    quantity: int,
    stop_loss_price: Optional[float],
    take_profit_price: Optional[float],
    config: dict[str, Any],
    mode: str = EXECUTION_MODE,
    today_used_amount: float = 0.0,
    check_daily_limit: bool = True,
    live_price: Optional[float] = None,
) -> tuple[str, float]:
    """三道硬風控檢查：模式鎖 + 白名單 + 單筆/單日上限 + 買單強制停損與現價合理性鎖。"""
    if str(mode or "").upper() != EXECUTION_MODE:
        raise AutoTradeValidationError("第一期僅開放 SIMULATION 模擬模式，拒絕未授權實盤模式")

    sym = normalize_symbol(symbol)
    whitelist = config.get("whitelist") or []
    if sym not in whitelist:
        raise AutoTradeValidationError(
            f"標的 {sym} 不在核准白名單內（目前允許：{', '.join(whitelist)}）"
        )

    side_u = str(side or "").upper()
    if side_u not in {"BUY", "SELL"}:
        raise AutoTradeValidationError(f"不支援的買賣方向：{side}")

    if condition_op not in {"<=", ">="}:
        raise AutoTradeValidationError(f"條件符號必須為 <= 或 >=，收到：{condition_op}")

    if trigger_price <= 0:
        raise AutoTradeValidationError("觸發價格必須大於 0")
    if quantity <= 0:
        raise AutoTradeValidationError("下單股數必須為正整數")

    estimated_amount = round(float(trigger_price) * int(quantity), 2)
    max_order = float(config.get("max_order_amount") or DEFAULT_MAX_ORDER_AMOUNT)
    if estimated_amount > max_order:
        raise AutoTradeValidationError(
            f"單筆預估金額 NT$ {estimated_amount:,.0f} 超過單筆上限 NT$ {max_order:,.0f}"
        )

    if check_daily_limit:
        max_daily = float(config.get("max_daily_amount") or DEFAULT_MAX_DAILY_AMOUNT)
        if today_used_amount + estimated_amount > max_daily:
            raise AutoTradeValidationError(
                f"今日已用額度 NT$ {today_used_amount:,.0f} 加上本筆 NT$ {estimated_amount:,.0f} "
                f"將超過單日上限 NT$ {max_daily:,.0f}"
            )

    _validate_price_sanity(
        side=side_u,
        condition_op=condition_op,
        trigger_price=float(trigger_price),
        stop_loss_price=stop_loss_price,
        take_profit_price=take_profit_price,
        live_price=live_price,
    )

    return sym, estimated_amount


def compute_proposal_from_stats(
    symbol: str,
    name: str,
    stats: dict[str, Any],
    config: dict[str, Any],
) -> dict[str, Any]:
    """依台新即時現價（優先）或本地日 K 統計，產出不超額、必帶合理停損的買進條件單。"""
    live_p = _opt_float(stats.get("live_price"))
    close = round(float(live_p if live_p and live_p > 0 else (stats.get("close") or 0.0)), 2)
    price_source = str(stats.get("price_source") or ("TAISHIN_LIVE" if live_p and live_p > 0 else "MD_PRICE"))
    if close <= 0:
        ref = BUILTIN_REF_STATS.get(symbol) or {"close": 100.0, "atr_14": 2.5, "ma20": 98.5}
        close = ref["close"]
        price_source = "BUILTIN_FALLBACK"

    ma20 = float(stats.get("ma20") or close)
    atr_14 = float(stats.get("atr_14") or round(max(0.05, close * 0.025), 2))
    if atr_14 <= 0 or atr_14 > close * 0.15:
        atr_14 = round(max(0.05, close * 0.025), 2)

    if price_source == "TAISHIN_LIVE":
        src_prefix = f"依台新 Nova 最新現價 {close:.2f} 計算"
        ma_label = f"參考均價（{ma20:.2f}）"
    elif price_source == "MD_PRICE":
        src_prefix = f"依本地日線收盤 {close:.2f} 計算"
        ma_label = f"月線 MA20（{ma20:.2f}）"
    else:
        src_prefix = f"尚無台新即時報價與本地日線，暫以基準價 {close:.2f} 試算"
        ma_label = f"參考均價（{ma20:.2f}）"

    if close >= ma20:
        condition_op = "<="
        # 低接買單必滿足 trigger_price < live_price（現價 -1% ~ -2%）
        min_low_buy = round(close * 0.98, 2)
        max_low_buy = round(close * 0.99, 2)
        candidate = round(max(ma20, close - 0.6 * atr_14), 2)
        trigger_price = min(max(candidate, min_low_buy), max_low_buy)
        if trigger_price >= close:
            trigger_price = round(max(0.01, close - 0.05), 2)
        strategy_desc = (
            f"{src_prefix}，站穩{ma_label}，採支撐回測低接承接（現價 <= {trigger_price:.2f}）。"
        )
    else:
        condition_op = ">="
        # 突破買單必滿足 trigger_price > live_price（現價 +0.5% ~ +2.5%）
        min_breakout = round(close * 1.005, 2)
        max_breakout = round(close * 1.025, 2)
        candidate = round(min(ma20, close + 0.5 * atr_14), 2)
        trigger_price = min(max(candidate, min_breakout), max_breakout)
        if trigger_price <= close:
            trigger_price = round(close + 0.05, 2)
        strategy_desc = (
            f"{src_prefix}，位於{ma_label}下方，採突破轉強確認進場（現價 >= {trigger_price:.2f}）。"
        )

    stop_loss_price = round(max(0.01, trigger_price - 2.0 * atr_14), 2)
    # 停損價必須同時嚴格低於觸發價與最新現價（不可突破買進後停損反高於現價）
    upper_sl_bound = min(trigger_price, close)
    if stop_loss_price >= upper_sl_bound:
        stop_loss_price = round(max(0.01, upper_sl_bound - max(atr_14, upper_sl_bound * 0.03)), 2)
    if stop_loss_price >= upper_sl_bound:
        stop_loss_price = round(max(0.01, upper_sl_bound * 0.95), 2)

    take_profit_price = round(trigger_price + 3.0 * atr_14, 2)
    if take_profit_price <= trigger_price:
        take_profit_price = round(trigger_price * 1.05, 2)

    max_order = float(config.get("max_order_amount") or DEFAULT_MAX_ORDER_AMOUNT)
    raw_qty = int(max_order // trigger_price)
    if raw_qty >= 1000:
        quantity = (raw_qty // 1000) * 1000
    elif raw_qty >= 100:
        quantity = (raw_qty // 50) * 50
    else:
        quantity = max(1, raw_qty)
    # 確保浮點四捨五入後絕不超單筆上限
    while quantity > 1 and round(trigger_price * quantity, 2) > max_order:
        quantity -= 1

    estimated_amount = round(trigger_price * quantity, 2)
    atr_note = "（依現價重估）" if stats.get("atr_rescaled") else ""
    reasoning = (
        f"{strategy_desc} 依 14 日 ATR（{atr_14:.2f}{atr_note}）鎖定 2×ATR 停損 {stop_loss_price:.2f}、"
        f"3×ATR 停利 {take_profit_price:.2f}，建議 {quantity} 股（預估 NT$ {estimated_amount:,.0f}）。"
    )

    return {
        "symbol": symbol,
        "name": name,
        "side": "BUY",
        "condition_op": condition_op,
        "trigger_price": trigger_price,
        "quantity": quantity,
        "estimated_amount": estimated_amount,
        "stop_loss_price": stop_loss_price,
        "take_profit_price": take_profit_price,
        "atr_14": round(atr_14, 2),
        "reference_price": close,
        "price_source": price_source,
        "valid_until": default_valid_until(),
        "reasoning": reasoning,
        "mode": EXECUTION_MODE,
    }


# ───────────────────────── DB 讀寫與稽核軌跡 ─────────────────────────


async def ensure_indexes(db=None) -> None:
    mongo = await _resolve_db(db)
    await mongo[ORDERS_COLL].create_index([("order_id", 1)], unique=True)
    await mongo[ORDERS_COLL].create_index([("status", 1), ("created_at", -1)])
    await mongo[AUDIT_COLL].create_index([("timestamp", -1)])
    await mongo[QUOTES_COLL].create_index([("symbol", 1)], unique=True)


async def _append_audit(
    mongo,
    *,
    actor: str,
    actor_role: str,
    action: str,
    detail: str,
    order_id: str = "",
    symbol: str = "",
    meta: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    doc = {
        "audit_id": f"AUD-{uuid4().hex[:12].upper()}",
        "timestamp": now_iso(),
        "actor": str(actor or "system"),
        "actor_role": str(actor_role or "system"),
        "action": str(action),
        "order_id": str(order_id or ""),
        "symbol": str(symbol or ""),
        "detail": str(detail),
        "meta": meta or {},
    }
    await mongo[AUDIT_COLL].insert_one(doc)
    doc.pop("_id", None)
    return doc


async def get_config(db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    doc = await mongo[CONFIG_COLL].find_one({"_id": "singleton"})
    if not doc:
        doc = _default_config_doc()
        await mongo[CONFIG_COLL].update_one({"_id": "singleton"}, {"$set": doc}, upsert=True)
    out = {k: v for k, v in doc.items() if k != "_id"}
    out["mode"] = EXECUTION_MODE
    hb = dict(out.get("executor_heartbeat") or {})
    online, age_sec = _is_heartbeat_online(hb)
    hb["online"] = online
    hb["seconds_ago"] = age_sec
    out["executor_heartbeat"] = hb
    out["runner_heartbeat"] = _build_runner_status(out.get("runner_heartbeat"))
    return out


async def update_config(payload: dict[str, Any], actor: str = "admin", db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    current = await get_config(db=mongo)

    if "mode" in payload and str(payload["mode"]).upper() != EXECUTION_MODE:
        raise AutoTradeValidationError("第一期硬鎖定 SIMULATION 模擬模式，禁止切換實盤")

    whitelist = (
        normalize_whitelist(payload["whitelist"])
        if "whitelist" in payload and payload["whitelist"] is not None
        else list(current["whitelist"])
    )
    initial_capital = float(
        payload["initial_capital"] if payload.get("initial_capital") is not None else current["initial_capital"]
    )
    max_order_amount = float(
        payload["max_order_amount"] if payload.get("max_order_amount") is not None else current["max_order_amount"]
    )
    max_daily_amount = float(
        payload["max_daily_amount"] if payload.get("max_daily_amount") is not None else current["max_daily_amount"]
    )

    if initial_capital <= 0 or max_order_amount <= 0 or max_daily_amount <= 0:
        raise AutoTradeValidationError("本金與風控上限必須大於 0")
    if max_order_amount > max_daily_amount:
        raise AutoTradeValidationError("單筆下單上限不可高於單日成交總額上限")
    if max_daily_amount > initial_capital:
        raise AutoTradeValidationError("單日成交總額上限不可高於模擬總本金")

    updated_fields = {
        "mode": EXECUTION_MODE,
        "whitelist": whitelist,
        "initial_capital": initial_capital,
        "max_order_amount": max_order_amount,
        "max_daily_amount": max_daily_amount,
        "updated_at": now_iso(),
    }
    await mongo[CONFIG_COLL].update_one({"_id": "singleton"}, {"$set": updated_fields}, upsert=True)
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="CONFIG_UPDATED",
        detail=(
            f"更新風控設定：白名單 {','.join(whitelist)}；"
            f"單筆上限 NT$ {max_order_amount:,.0f}；單日上限 NT$ {max_daily_amount:,.0f}"
        ),
        meta=updated_fields,
    )
    return await get_config(db=mongo)


async def set_kill_switch(paused: bool, actor: str = "admin", reason: str = "", db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    await get_config(db=mongo)
    paused_bool = bool(paused)
    await mongo[CONFIG_COLL].update_one(
        {"_id": "singleton"},
        {"$set": {"kill_switch": paused_bool, "updated_at": now_iso()}},
        upsert=True,
    )
    detail = f"{'啟動' if paused_bool else '解除'}緊急煞車"
    if reason:
        detail = f"{detail}（{reason}）"
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="KILL_SWITCH_TOGGLED",
        detail=detail,
        meta={"paused": paused_bool, "reason": reason},
    )
    return await get_config(db=mongo)


async def record_heartbeat(
    host: str,
    broker_name: str = "SimBroker",
    note: str = "",
    mode: str = EXECUTION_MODE,
    db=None,
) -> dict[str, Any]:
    if str(mode or "").upper() != EXECUTION_MODE:
        raise AutoTradeValidationError("拒絕非 SIMULATION 模式的執行器心跳")
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)
    hb = {
        "last_seen": now_iso(),
        "host": str(host or "unknown-pc")[:80],
        "broker_name": str(broker_name or "SimBroker")[:40],
        "online": True,
        "last_note": str(note or "")[:160],
    }
    await mongo[CONFIG_COLL].update_one(
        {"_id": "singleton"},
        {"$set": {"executor_heartbeat": hb, "updated_at": now_iso()}},
        upsert=True,
    )
    return {
        "ok": True,
        "mode": EXECUTION_MODE,
        "paused": bool(cfg.get("kill_switch")),
        "executor_heartbeat": hb,
    }


def _opt_float(val: Any) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return None
    try:
        f = float(val)
        return round(f, 4)
    except (TypeError, ValueError):
        return None


def _opt_int(val: Any) -> Optional[int]:
    if val is None or isinstance(val, bool):
        return None
    try:
        return int(round(float(val)))
    except (TypeError, ValueError):
        return None


def _normalize_runner_mode(raw: Any) -> str:
    mode_u = str(raw or EXECUTION_MODE).strip().upper()
    if mode_u in {"SIM", "SIMULATION", "READONLY", "SIM_READONLY"}:
        return EXECUTION_MODE
    raise AutoTradeValidationError("第一期僅開放 SIMULATION 模擬模式，拒絕未授權實盤報價推播")


async def push_live_quotes(payload: dict[str, Any], db=None) -> dict[str, Any]:
    """接收家中 PC 推播的台新 Nova API 唯讀即時行情並持久化於資料庫。"""
    runner_mode = _normalize_runner_mode(payload.get("runner_mode"))
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)

    raw_quotes = payload.get("quotes")
    if not isinstance(raw_quotes, list):
        raise AutoTradeValidationError("quotes 必須為陣列格式")

    now_ts = now_iso()
    pushed_at = str(payload.get("pushed_at") or now_ts).strip()[:40]
    market_open = bool(payload.get("market_open", False))
    host = str(payload.get("host") or (cfg.get("executor_heartbeat") or {}).get("host") or "home-pc")[:80]

    saved_quotes: list[dict[str, Any]] = []
    sources: list[str] = []

    for item in raw_quotes:
        if not isinstance(item, dict):
            continue
        sym = normalize_symbol(item.get("symbol"))
        src = str(item.get("source") or "TAISHIN_NOVA_READONLY").strip()[:48]
        if src and src not in sources:
            sources.append(src)
        doc = {
            "symbol": sym,
            "name": str(item.get("name") or BUILTIN_NAMES.get(sym, sym)).strip()[:40],
            "date": str(item.get("date") or today_str()).strip()[:20],
            "reference_price": _opt_float(item.get("reference_price")),
            "last_price": _opt_float(item.get("last_price")),
            "close_price": _opt_float(item.get("close_price")),
            "change": _opt_float(item.get("change")),
            "change_percent": _opt_float(item.get("change_percent")),
            "total_volume": _opt_int(item.get("total_volume")),
            "bid_price": _opt_float(item.get("bid_price")),
            "ask_price": _opt_float(item.get("ask_price")),
            "quote_time": str(item.get("quote_time") or "").strip()[:32],
            "source": src,
            "pushed_at": pushed_at,
            "updated_at": now_ts,
        }
        await mongo[QUOTES_COLL].update_one({"symbol": sym}, {"$set": doc}, upsert=True)
        saved_quotes.append(doc)

    quote_source = sources[0] if sources else "TAISHIN_NOVA_READONLY"
    runner_hb = {
        "last_quote_push_at": now_ts,
        "pushed_at": pushed_at,
        "quote_source": quote_source,
        "runner_mode": runner_mode,
        "market_open": market_open,
        "symbols_count": len(saved_quotes),
        "host": host,
        "is_online": True,
    }
    exec_hb = {
        "last_seen": now_ts,
        "host": host,
        "broker_name": "SimBroker (Taishin ReadOnly)" if "TAISHIN" in quote_source.upper() else "SimBroker",
        "online": True,
        "last_note": f"quotes_push:{len(saved_quotes)}",
    }
    await mongo[CONFIG_COLL].update_one(
        {"_id": "singleton"},
        {"$set": {"runner_heartbeat": runner_hb, "executor_heartbeat": exec_hb, "updated_at": now_ts}},
        upsert=True,
    )

    return {
        "ok": True,
        "count": len(saved_quotes),
        "quotes": saved_quotes,
        "runner_status": _build_runner_status(runner_hb, live_quotes_count=len(saved_quotes)),
    }


async def _load_symbol_stats_and_names(symbols: list[str], mongo) -> tuple[dict[str, dict[str, Any]], dict[str, str]]:
    stats_map: dict[str, dict[str, Any]] = {}
    name_map: dict[str, str] = dict(BUILTIN_NAMES)

    # 讀取快取的 stock_info 中文名（0 FinMind 額度）
    try:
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
                    sid = str(row.get("stock_id") or "").strip().upper()
                    sname = str(row.get("stock_name") or "").strip()
                    if sid and sname:
                        name_map[sid] = sname
    except Exception:
        pass

    # 讀取雲端已收存的台新即時報價（優先權最高）
    live_quote_map = await _load_live_quote_map(symbols, mongo)

    # 讀取本地 md_price 日 K 計算 MA20 與 ATR(14)
    md_stats_map: dict[str, dict[str, Any]] = {}
    try:
        docs = await (
            mongo.md_price.find(
                {"symbol": {"$in": symbols}},
                {"_id": 0, "symbol": 1, "date": 1, "open": 1, "high": 1, "low": 1, "close": 1, "volume": 1},
            )
            .sort("date", -1)
            .limit(len(symbols) * 35)
            .to_list(length=len(symbols) * 35)
        )
        grouped: dict[str, list[dict[str, Any]]] = {}
        for d in docs:
            grouped.setdefault(str(d.get("symbol") or "").upper(), []).append(d)
        for sym, rows in grouped.items():
            computed = compute_db_daily_stats(rows)
            if computed:
                md_stats_map[sym] = computed
    except Exception as exc:
        logger.debug("auto_trade md_price read skipped: %s", exc)

    for sym in symbols:
        lq = live_quote_map.get(sym)
        if lq and lq.get("name"):
            name_map[sym] = str(lq["name"]).strip()
        live_p = _extract_live_quote_price(lq)
        md_s = md_stats_map.get(sym)

        if live_p is not None and live_p > 0:
            atr_rescaled = False
            if md_s and float(md_s.get("close") or 0) > 0:
                md_close = float(md_s["close"])
                md_atr = float(md_s.get("atr_14") or 0.0)
                md_ma20 = float(md_s.get("ma20") or 0.0)
                divergence = abs(md_close - live_p) / live_p
                if divergence > 0.15:
                    # 舊資料價差超過 15%（例如未除權息／分割）：絕對以台新現價為準，並依比例重估 2%~3% ATR14
                    raw_ratio = (md_atr / md_close) if md_atr > 0 else 0.025
                    atr_ratio = min(0.03, max(0.02, raw_ratio))
                    atr_14 = round(max(0.05, live_p * atr_ratio), 2)
                    if md_ma20 > 0:
                        ma_ratio = min(1.08, max(0.92, md_ma20 / md_close))
                        ma20 = round(live_p * ma_ratio, 2)
                    else:
                        ma20 = live_p
                    atr_rescaled = True
                else:
                    if 0.005 * live_p <= md_atr <= 0.10 * live_p:
                        atr_14 = round(md_atr, 2)
                    else:
                        atr_14 = round(max(0.05, live_p * 0.025), 2)
                        atr_rescaled = True
                    ma20 = round(md_ma20, 2) if md_ma20 > 0 else live_p
            else:
                atr_14 = round(max(0.05, live_p * 0.025), 2)
                ref_p = _opt_float(lq.get("reference_price")) if lq else None
                if ref_p and ref_p > 0 and abs(ref_p - live_p) / live_p <= 0.15:
                    ma20 = round(ref_p, 2)
                else:
                    ma20 = live_p
                atr_rescaled = True

            stats_map[sym] = {
                "as_of": str((lq or {}).get("date") or today_str()),
                "close": live_p,
                "live_price": live_p,
                "ma20": ma20,
                "atr_14": atr_14,
                "price_source": "TAISHIN_LIVE",
                "quote_source": str((lq or {}).get("source") or "TAISHIN_NOVA_READONLY"),
                "quote_time": str((lq or {}).get("quote_time") or ""),
                "atr_rescaled": atr_rescaled,
            }
        elif md_s:
            stats_map[sym] = {
                **md_s,
                "live_price": None,
                "price_source": "MD_PRICE",
                "atr_rescaled": False,
            }
        else:
            ref = BUILTIN_REF_STATS.get(sym) or {"close": 100.0, "atr_14": 2.5, "ma20": 98.5}
            stats_map[sym] = {
                "as_of": today_str(),
                "close": ref["close"],
                "live_price": None,
                "ma20": ref["ma20"],
                "atr_14": ref["atr_14"],
                "price_source": "BUILTIN_FALLBACK",
                "atr_rescaled": False,
            }
    return stats_map, name_map


async def _compute_today_used_amount(mongo) -> float:
    prefix = today_str()
    docs = await mongo[ORDERS_COLL].find(
        {"status": {"$in": ["FILLED", "CLOSED"]}},
        {"_id": 0, "filled_at": 1, "filled_price": 1, "quantity": 1, "estimated_amount": 1},
    ).to_list(length=500)
    total = 0.0
    for d in docs:
        filled_at = str(d.get("filled_at") or "")
        if filled_at.startswith(prefix):
            fp = float(d.get("filled_price") or 0.0)
            qty = int(d.get("quantity") or 0)
            amt = round(fp * qty, 2) if fp > 0 and qty > 0 else float(d.get("estimated_amount") or 0.0)
            total += amt
    return round(total, 2)


async def generate_proposals(actor: str = "admin", db=None) -> dict[str, Any]:
    """掃描白名單與本地 md_price，產生當日 AI 盤前買進條件單提案。"""
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)
    whitelist = list(cfg["whitelist"])
    stats_map, name_map = await _load_symbol_stats_and_names(whitelist, mongo)

    existing_active = await mongo[ORDERS_COLL].find(
        {"status": {"$in": ["PENDING", "ARMED"]}},
        {"_id": 0, "symbol": 1},
    ).to_list(length=200)
    active_symbols = {str(d.get("symbol") or "").upper() for d in existing_active}

    created: list[dict[str, Any]] = []
    skipped: list[str] = []
    ts = now_iso()

    for sym in whitelist:
        if sym in active_symbols:
            skipped.append(sym)
            continue
        proposal = compute_proposal_from_stats(sym, name_map.get(sym, sym), stats_map[sym], cfg)
        ref_live_price = stats_map[sym].get("live_price") or (
            stats_map[sym].get("close") if stats_map[sym].get("price_source") == "MD_PRICE" else None
        )
        validate_order_risk(
            symbol=proposal["symbol"],
            side=proposal["side"],
            condition_op=proposal["condition_op"],
            trigger_price=proposal["trigger_price"],
            quantity=proposal["quantity"],
            stop_loss_price=proposal["stop_loss_price"],
            take_profit_price=proposal["take_profit_price"],
            config=cfg,
            mode=EXECUTION_MODE,
            check_daily_limit=False,
            live_price=ref_live_price,
        )
        doc = {
            **proposal,
            "order_id": f"AT-{taipei_now().strftime('%Y%m%d')}-{uuid4().hex[:6].upper()}",
            "status": "PENDING",
            "approved_by": None,
            "approved_at": None,
            "filled_price": None,
            "filled_at": None,
            "closed_price": None,
            "closed_at": None,
            "close_reason": None,
            "fee": 0,
            "tax": 0,
            "pnl": 0.0,
            "created_at": ts,
            "updated_at": ts,
        }
        await mongo[ORDERS_COLL].insert_one(doc)
        doc.pop("_id", None)
        created.append(doc)
        await _append_audit(
            mongo,
            actor=actor,
            actor_role="admin",
            action="PROPOSAL_GENERATED",
            order_id=doc["order_id"],
            symbol=sym,
            detail=(
                f"AI 盤前提案 {sym}（{doc['name']}）{doc['condition_op']} {doc['trigger_price']} "
                f"× {doc['quantity']} 股，停損 {doc['stop_loss_price']}"
            ),
        )

    return {"created": created, "skipped_symbols": skipped}


async def create_manual_order(payload: dict[str, Any], actor: str = "admin", db=None) -> dict[str, Any]:
    """手動建立白名單條件單（PENDING），必過三道硬風控。"""
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)
    today_used = await _compute_today_used_amount(mongo)

    raw_sym = str(payload.get("symbol") or "").strip().upper()
    live_price = await _resolve_reference_price(raw_sym, mongo)

    sym, estimated_amount = validate_order_risk(
        symbol=payload.get("symbol", ""),
        side=payload.get("side", "BUY"),
        condition_op=payload.get("condition_op", "<="),
        trigger_price=float(payload.get("trigger_price") or 0),
        quantity=int(payload.get("quantity") or 0),
        stop_loss_price=float(payload["stop_loss_price"]) if payload.get("stop_loss_price") is not None else None,
        take_profit_price=float(payload["take_profit_price"]) if payload.get("take_profit_price") is not None else None,
        config=cfg,
        mode=str(payload.get("mode") or EXECUTION_MODE),
        today_used_amount=today_used,
        check_daily_limit=True,
        live_price=live_price,
    )

    stats_map, name_map = await _load_symbol_stats_and_names([sym], mongo)
    ts = now_iso()
    doc = {
        "order_id": f"AT-{taipei_now().strftime('%Y%m%d')}-{uuid4().hex[:6].upper()}",
        "symbol": sym,
        "name": str(payload.get("name") or name_map.get(sym, sym)),
        "side": str(payload.get("side") or "BUY").upper(),
        "condition_op": str(payload.get("condition_op") or "<="),
        "trigger_price": round(float(payload["trigger_price"]), 2),
        "quantity": int(payload["quantity"]),
        "estimated_amount": estimated_amount,
        "stop_loss_price": round(float(payload["stop_loss_price"]), 2) if payload.get("stop_loss_price") is not None else None,
        "take_profit_price": round(float(payload["take_profit_price"]), 2) if payload.get("take_profit_price") is not None else None,
        "atr_14": round(float(stats_map[sym].get("atr_14") or 0), 2),
        "valid_until": str(payload.get("valid_until") or default_valid_until()),
        "reasoning": str(payload.get("reasoning") or "管理員手動建立條件單").strip(),
        "mode": EXECUTION_MODE,
        "status": "PENDING",
        "approved_by": None,
        "approved_at": None,
        "filled_price": None,
        "filled_at": None,
        "closed_price": None,
        "closed_at": None,
        "close_reason": None,
        "fee": 0,
        "tax": 0,
        "pnl": 0.0,
        "created_at": ts,
        "updated_at": ts,
    }
    await mongo[ORDERS_COLL].insert_one(doc)
    doc.pop("_id", None)
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="ORDER_CREATED",
        order_id=doc["order_id"],
        symbol=sym,
        detail=f"手動建立條件單 {sym} {doc['condition_op']} {doc['trigger_price']} × {doc['quantity']} 股",
    )
    return doc


async def approve_order(
    order_id: str,
    overrides: Optional[dict[str, Any]] = None,
    actor: str = "admin",
    db=None,
) -> dict[str, Any]:
    """審核通過 PENDING 條件單為 ARMED（允許微調觸發價/股數/停損/停利，必重過三道硬風控）。"""
    mongo = await _resolve_db(db)
    order = await mongo[ORDERS_COLL].find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise AutoTradeNotFoundError(f"找不到條件單 {order_id}")
    if order["status"] != "PENDING":
        raise AutoTradeValidationError(f"僅 PENDING 狀態可核准，目前狀態為 {order['status']}")

    cfg = await get_config(db=mongo)
    today_used = await _compute_today_used_amount(mongo)
    ov = overrides or {}

    if ov.get("mode") and str(ov["mode"]).upper() != EXECUTION_MODE:
        raise AutoTradeValidationError("第一期僅開放 SIMULATION 模擬模式")

    trigger_price = round(float(ov["trigger_price"] if ov.get("trigger_price") is not None else order["trigger_price"]), 2)
    quantity = int(ov["quantity"] if ov.get("quantity") is not None else order["quantity"])
    stop_loss_price = (
        round(float(ov["stop_loss_price"]), 2)
        if "stop_loss_price" in ov and ov["stop_loss_price"] is not None
        else order.get("stop_loss_price")
    )
    if "stop_loss_price" in ov and ov["stop_loss_price"] is None:
        stop_loss_price = None
    take_profit_price = (
        round(float(ov["take_profit_price"]), 2)
        if "take_profit_price" in ov and ov["take_profit_price"] is not None
        else order.get("take_profit_price")
    )
    condition_op = str(ov.get("condition_op") or order["condition_op"])

    live_price = await _resolve_reference_price(order["symbol"], mongo)
    sym, estimated_amount = validate_order_risk(
        symbol=order["symbol"],
        side=order["side"],
        condition_op=condition_op,
        trigger_price=trigger_price,
        quantity=quantity,
        stop_loss_price=stop_loss_price,
        take_profit_price=take_profit_price,
        config=cfg,
        mode=EXECUTION_MODE,
        today_used_amount=today_used,
        check_daily_limit=True,
        live_price=live_price,
    )

    ts = now_iso()
    patch = {
        "condition_op": condition_op,
        "trigger_price": trigger_price,
        "quantity": quantity,
        "estimated_amount": estimated_amount,
        "stop_loss_price": stop_loss_price,
        "take_profit_price": take_profit_price,
        "status": "ARMED",
        "approved_by": actor,
        "approved_at": ts,
        "updated_at": ts,
    }
    await mongo[ORDERS_COLL].update_one({"order_id": order_id}, {"$set": patch})
    updated = {**order, **patch}
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="ORDER_APPROVED",
        order_id=order_id,
        symbol=sym,
        detail=(
            f"核准交給 PC 待命：{sym} {condition_op} {trigger_price} × {quantity} 股"
            f"（停損 {stop_loss_price} / 停利 {take_profit_price}）"
        ),
    )
    return updated


async def reject_order(order_id: str, reason: str = "", actor: str = "admin", db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    order = await mongo[ORDERS_COLL].find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise AutoTradeNotFoundError(f"找不到條件單 {order_id}")
    if order["status"] != "PENDING":
        raise AutoTradeValidationError(f"僅 PENDING 狀態可駁回，目前狀態為 {order['status']}")

    ts = now_iso()
    patch = {"status": "REJECTED", "close_reason": reason or "管理員駁回", "updated_at": ts}
    await mongo[ORDERS_COLL].update_one({"order_id": order_id}, {"$set": patch})
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="ORDER_REJECTED",
        order_id=order_id,
        symbol=order["symbol"],
        detail=f"駁回提案 {order['symbol']}：{reason or '不予執行'}",
    )
    return {**order, **patch}


async def cancel_order(order_id: str, reason: str = "", actor: str = "admin", db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    order = await mongo[ORDERS_COLL].find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise AutoTradeNotFoundError(f"找不到條件單 {order_id}")
    if order["status"] not in {"PENDING", "ARMED"}:
        raise AutoTradeValidationError(f"僅 PENDING 或 ARMED 狀態可撤單，目前狀態為 {order['status']}")

    ts = now_iso()
    patch = {"status": "CANCELLED", "close_reason": reason or "管理員撤單", "updated_at": ts}
    await mongo[ORDERS_COLL].update_one({"order_id": order_id}, {"$set": patch})
    await _append_audit(
        mongo,
        actor=actor,
        actor_role="admin",
        action="ORDER_CANCELLED",
        order_id=order_id,
        symbol=order["symbol"],
        detail=f"撤銷條件單 {order['symbol']}：{reason or '手動撤單'}",
    )
    return {**order, **patch}


async def list_armed_for_executor(db=None) -> dict[str, Any]:
    """供本機 PC 執行器讀取待命單與需盯盤平倉部位；若 kill_switch 為 true 必回空清單。"""
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)
    paused = bool(cfg.get("kill_switch"))
    if paused:
        return {
            "mode": EXECUTION_MODE,
            "paused": True,
            "whitelist": list(cfg.get("whitelist") or DEFAULT_WHITELIST),
            "orders": [],
            "open_positions": [],
        }
    armed = await mongo[ORDERS_COLL].find({"status": "ARMED"}, {"_id": 0}).sort("created_at", 1).to_list(length=200)
    filled = await mongo[ORDERS_COLL].find({"status": "FILLED"}, {"_id": 0}).sort("filled_at", 1).to_list(length=200)
    return {
        "mode": EXECUTION_MODE,
        "paused": False,
        "whitelist": list(cfg.get("whitelist") or DEFAULT_WHITELIST),
        "orders": armed,
        "open_positions": filled,
    }


async def report_executor_fill(payload: dict[str, Any], db=None) -> dict[str, Any]:
    """本機 PC 模擬執行器回報進場成交（ARMED→FILLED）或觸及停損/停利平倉（FILLED→CLOSED）。"""
    if str(payload.get("mode") or EXECUTION_MODE).upper() != EXECUTION_MODE:
        raise AutoTradeValidationError("第一期僅接受 SIMULATION 模擬成交回報")

    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)
    order_id = str(payload.get("order_id") or "").strip()
    event = str(payload.get("event") or "FILL").upper()
    fill_price = round(float(payload.get("price") or 0.0), 2)
    if fill_price <= 0:
        raise AutoTradeValidationError("回報成交價必須大於 0")

    order = await mongo[ORDERS_COLL].find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise AutoTradeNotFoundError(f"找不到條件單 {order_id}")

    if cfg.get("kill_switch"):
        raise AutoTradeConflictError("緊急煞車啟動中，拒絕執行任何模擬成交或平倉")

    ts = now_iso()
    qty = int(order["quantity"])
    sym = order["symbol"]
    broker_name = str(payload.get("broker_name") or "SimBroker")

    if event == "FILL":
        if order["status"] != "ARMED":
            raise AutoTradeValidationError(f"僅 ARMED 狀態可回報成交，目前狀態為 {order['status']}")

        amount = round(fill_price * qty, 2)
        today_used = await _compute_today_used_amount(mongo)
        max_daily = float(cfg.get("max_daily_amount") or DEFAULT_MAX_DAILY_AMOUNT)
        if today_used + amount > max_daily:
            await _append_audit(
                mongo,
                actor=broker_name,
                actor_role="executor",
                action="DAILY_LIMIT_BLOCKED",
                order_id=order_id,
                symbol=sym,
                detail=f"單日成交總額超限攔截（已用 {today_used:,.0f} + 本筆 {amount:,.0f} > 上限 {max_daily:,.0f}）",
            )
            raise AutoTradeValidationError(
                f"今日已用額度 NT$ {today_used:,.0f} 加上本筆 NT$ {amount:,.0f} 超過單日上限 NT$ {max_daily:,.0f}"
            )

        buy_fee = calc_commission_fee(amount)
        patch = {
            "status": "FILLED",
            "filled_price": fill_price,
            "filled_at": ts,
            "fee": buy_fee,
            "tax": 0,
            "pnl": round(float(-buy_fee), 2),
            "updated_at": ts,
        }
        await mongo[ORDERS_COLL].update_one({"order_id": order_id}, {"$set": patch})
        await _append_audit(
            mongo,
            actor=broker_name,
            actor_role="executor",
            action="ORDER_FILLED",
            order_id=order_id,
            symbol=sym,
            detail=f"[{broker_name} 模擬成交] {sym} 買進 {qty} 股 @ {fill_price:.2f}（手續費 NT$ {buy_fee}）",
            meta={"price": fill_price, "quantity": qty, "fee": buy_fee},
        )
        return {**order, **patch}

    if event == "CLOSE":
        if order["status"] != "FILLED":
            raise AutoTradeValidationError(f"僅 FILLED 持有部位可回報平倉，目前狀態為 {order['status']}")

        entry_price = float(order.get("filled_price") or order["trigger_price"])
        sell_amount = round(fill_price * qty, 2)
        sell_fee = calc_commission_fee(sell_amount)
        sell_tax = calc_securities_tax(sym, sell_amount)
        total_fee = int(order.get("fee") or 0) + sell_fee
        gross_pnl = (fill_price - entry_price) * qty
        net_pnl = round(gross_pnl - total_fee - sell_tax, 2)
        close_reason = str(payload.get("reason") or "STOP_LOSS_OR_TAKE_PROFIT")

        patch = {
            "status": "CLOSED",
            "closed_price": fill_price,
            "closed_at": ts,
            "close_reason": close_reason,
            "fee": total_fee,
            "tax": sell_tax,
            "pnl": net_pnl,
            "updated_at": ts,
        }
        await mongo[ORDERS_COLL].update_one({"order_id": order_id}, {"$set": patch})
        await _append_audit(
            mongo,
            actor=broker_name,
            actor_role="executor",
            action="POSITION_CLOSED",
            order_id=order_id,
            symbol=sym,
            detail=(
                f"[{broker_name} 模擬平倉/{close_reason}] {sym} 賣出 {qty} 股 @ {fill_price:.2f}，"
                f"稅費 NT$ {total_fee + sell_tax}，淨損益 NT$ {net_pnl:+,.0f}"
            ),
            meta={"price": fill_price, "fee": total_fee, "tax": sell_tax, "pnl": net_pnl, "reason": close_reason},
        )
        return {**order, **patch}

    raise AutoTradeValidationError(f"不支援的回報事件：{event}")


async def get_overview(status: Optional[str] = None, db=None) -> dict[str, Any]:
    mongo = await _resolve_db(db)
    cfg = await get_config(db=mongo)

    query: dict[str, Any] = {}
    if status and status.upper() in VALID_STATUSES:
        query["status"] = status.upper()

    all_orders = await mongo[ORDERS_COLL].find({}, {"_id": 0}).sort("created_at", -1).to_list(length=500)
    orders = [o for o in all_orders if not query or o.get("status") == query["status"]]
    audit = await mongo[AUDIT_COLL].find({}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(length=50)
    raw_live_quotes = await mongo[QUOTES_COLL].find({}, {"_id": 0}).to_list(length=200)

    whitelist = list(cfg["whitelist"])
    wl_rank = {sym: idx for idx, sym in enumerate(whitelist)}
    live_quotes = sorted(
        raw_live_quotes,
        key=lambda q: (wl_rank.get(str(q.get("symbol") or "").upper(), 999), str(q.get("symbol") or "")),
    )
    live_quote_map: dict[str, dict[str, Any]] = {
        str(q.get("symbol") or "").upper(): q for q in live_quotes if q.get("symbol")
    }
    runner_status = _build_runner_status(cfg.get("runner_heartbeat"), live_quotes_count=len(live_quotes))

    watch_syms = list(cfg["whitelist"])
    for o in all_orders:
        if o.get("symbol") and o["symbol"] not in watch_syms:
            watch_syms.append(o["symbol"])
    for sym in live_quote_map:
        if sym not in watch_syms:
            watch_syms.append(sym)
    stats_map, name_map = await _load_symbol_stats_and_names(watch_syms, mongo)

    today_used = await _compute_today_used_amount(mongo)
    max_daily = float(cfg["max_daily_amount"])
    initial_capital = float(cfg["initial_capital"])

    realized_pnl = 0.0
    unrealized_pnl = 0.0
    open_positions_cost = 0.0
    total_fees_and_tax = 0
    counts = {s: 0 for s in VALID_STATUSES}

    for o in all_orders:
        st = o.get("status", "")
        if st in counts:
            counts[st] += 1
        total_fees_and_tax += int(o.get("fee") or 0) + int(o.get("tax") or 0)
        if st == "CLOSED":
            realized_pnl += float(o.get("pnl") or 0.0)
        elif st == "FILLED":
            entry_p = float(o.get("filled_price") or o.get("trigger_price") or 0.0)
            qty = int(o.get("quantity") or 0)
            open_positions_cost += entry_p * qty
            lq = live_quote_map.get(o["symbol"], {})
            live_p = _extract_live_quote_price(lq)
            ref_p = float(live_p or stats_map.get(o["symbol"], {}).get("close") or entry_p)
            est_exit_fee = calc_commission_fee(ref_p * qty)
            est_exit_tax = calc_securities_tax(o["symbol"], ref_p * qty)
            unrealized_pnl += (ref_p - entry_p) * qty - int(o.get("fee") or 0) - est_exit_fee - est_exit_tax

    quotes = {}
    for sym in watch_syms:
        if sym in stats_map:
            lq = live_quote_map.get(sym)
            live_p = _extract_live_quote_price(lq)
            quotes[sym] = {
                "symbol": sym,
                "name": (lq.get("name") if lq and lq.get("name") else None) or name_map.get(sym, sym),
                "close": float(live_p) if live_p else stats_map[sym]["close"],
                "ma20": stats_map[sym]["ma20"],
                "atr_14": stats_map[sym]["atr_14"],
                "price_source": stats_map[sym].get("price_source", "MD_PRICE"),
            }

    summary = {
        "mode": EXECUTION_MODE,
        "initial_capital": initial_capital,
        "available_cash": round(initial_capital + realized_pnl - open_positions_cost, 2),
        "open_positions_cost": round(open_positions_cost, 2),
        "realized_pnl": round(realized_pnl, 2),
        "unrealized_pnl": round(unrealized_pnl, 2),
        "total_fees_and_tax": int(total_fees_and_tax),
        "today_used_amount": today_used,
        "today_remaining_amount": round(max(0.0, max_daily - today_used), 2),
        "counts": counts,
    }

    return {
        "config": cfg,
        "summary": summary,
        "orders": orders,
        "audit": audit,
        "quotes": quotes,
        "live_quotes": live_quotes,
        "runner_status": runner_status,
    }
