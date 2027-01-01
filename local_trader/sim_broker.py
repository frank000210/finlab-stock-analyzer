"""第一期模擬券商實作（SimBroker）：即時抓 TWSE/TPEx MIS 與 CNYES 報價，不動真錢。"""

from __future__ import annotations

import logging
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import httpx

from .broker_base import BrokerAdapter, FillReport, OrderRequest, Quote

logger = logging.getLogger(__name__)

TAIPEI_TZ = timezone(timedelta(hours=8))
TWSE_MIS_URL = "https://mis.twse.com.tw/stock/api/getStockInfo.jsp"
CNYES_QUOTE_URL = "https://ws.api.cnyes.com/ws/api/v1/quote/quotes"
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    "Referer": "https://mis.twse.com.tw/stock/fibest.jsp",
}

FEE_RATE = 0.001425
MIN_FEE_TWD = 20
STOCK_TAX_RATE = 0.003
ETF_TAX_RATE = 0.001

DEFAULT_REF_PRICES: dict[str, float] = {
    "0050": 195.5,
    "3041": 28.4,
    "2498": 46.8,
}


def is_etf_symbol(symbol: str) -> bool:
    return str(symbol or "").strip().upper().startswith("00")


def calc_commission_fee(amount: float) -> int:
    """台股券商手續費：0.1425%，最低 NT$ 20。"""
    if amount <= 0:
        return 0
    return max(MIN_FEE_TWD, int(round(amount * FEE_RATE)))


def calc_securities_tax(symbol: str, amount: float) -> int:
    """台股證交稅（僅賣出課徵）：ETF 0.1%、一般個股 0.3%。"""
    if amount <= 0:
        return 0
    rate = ETF_TAX_RATE if is_etf_symbol(symbol) else STOCK_TAX_RATE
    return int(round(amount * rate))


def _to_float(raw: Any) -> Optional[float]:
    if raw is None or isinstance(raw, bool):
        return None
    s = str(raw).strip().replace(",", "")
    if not s or s in ("-", "--", "N/A", "null", "None"):
        return None
    try:
        val = float(s)
        return None if (math.isnan(val) or math.isinf(val)) else val
    except (TypeError, ValueError):
        return None


def _first_pipe_price(raw: Any) -> Optional[float]:
    if not raw:
        return None
    for part in str(raw).split("_"):
        val = _to_float(part)
        if val is not None and val > 0:
            return val
    return None


def parse_mis_quotes(msg_array: list[dict[str, Any]]) -> dict[str, Quote]:
    out: dict[str, Quote] = {}
    for row in msg_array or []:
        if not isinstance(row, dict):
            continue
        sym = str(row.get("c") or "").strip().upper()
        if not sym:
            continue
        price = _to_float(row.get("z"))
        if price is None or price <= 0:
            price = _first_pipe_price(row.get("b")) or _first_pipe_price(row.get("a")) or _to_float(row.get("y"))
        if price is None or price <= 0:
            continue
        candidate = Quote(
            symbol=sym,
            price=round(float(price), 2),
            source="LIVE_MIS",
            quote_time=str(row.get("t") or "").strip(),
        )
        if sym not in out or (_to_float(row.get("v")) or 0) > 0:
            out[sym] = candidate
    return out


def parse_cnyes_quotes(payload: dict[str, Any]) -> dict[str, Quote]:
    out: dict[str, Quote] = {}
    if not isinstance(payload, dict) or payload.get("statusCode") != 200:
        return out
    for item in payload.get("data") or []:
        if not isinstance(item, dict):
            continue
        parts = str(item.get("0") or "").split(":")
        if len(parts) < 2:
            continue
        sym = parts[1].strip().upper()
        price = _to_float(item.get("6")) or _to_float(item.get("21"))
        if price is None or price <= 0:
            continue
        out[sym] = Quote(
            symbol=sym,
            price=round(float(price), 2),
            source="LIVE_CNYES",
            quote_time=datetime.now(TAIPEI_TZ).strftime("%H:%M:%S"),
        )
    return out


class SimBrokerRiskError(ValueError):
    """SimBroker 執行前硬風控攔截：拒絕停損價異常或過期價格單成交。"""


class SimBroker(BrokerAdapter):
    """第一期模擬券商：只讀免費盤中報價與本地模擬撮合，絕不送出實盤委託。"""

    mode = "SIMULATION"
    broker_name = "SimBroker"

    def __init__(self, timeout: float = 5.0) -> None:
        self.timeout = timeout

    def _fetch_mis(self, symbols: list[str]) -> dict[str, Quote]:
        channels = []
        for s in symbols:
            channels.append(f"tse_{s}.tw")
            channels.append(f"otc_{s}.tw")
        try:
            with httpx.Client(timeout=self.timeout, verify=False, headers=_HEADERS) as client:
                resp = client.get(TWSE_MIS_URL, params={"ex_ch": "|".join(channels), "json": "1", "delay": "0"})
                if resp.status_code == 200:
                    return parse_mis_quotes(resp.json().get("msgArray") or [])
        except Exception as exc:
            logger.debug("SimBroker MIS fetch skipped: %s", exc)
        return {}

    def _fetch_cnyes(self, symbols: list[str]) -> dict[str, Quote]:
        codes = [f"TWS:{s}:STOCK" for s in symbols]
        try:
            with httpx.Client(timeout=self.timeout, verify=False, headers=_HEADERS) as client:
                resp = client.get(f"{CNYES_QUOTE_URL}/{','.join(codes)}")
                if resp.status_code == 200:
                    return parse_cnyes_quotes(resp.json())
        except Exception as exc:
            logger.debug("SimBroker CNYES fetch skipped: %s", exc)
        return {}

    def get_quotes(
        self,
        symbols: list[str],
        *,
        simulate: bool = False,
        armed_orders: list[dict[str, Any]] | None = None,
        open_positions: list[dict[str, Any]] | None = None,
    ) -> dict[str, Quote]:
        clean_syms = sorted({str(s).strip().upper() for s in symbols if str(s).strip()})
        if not clean_syms:
            return {}

        if simulate:
            return self._build_simulated_quotes(
                clean_syms,
                armed_orders=armed_orders or [],
                open_positions=open_positions or [],
            )

        quotes = self._fetch_mis(clean_syms)
        missing = [s for s in clean_syms if s not in quotes]
        if missing:
            quotes.update(self._fetch_cnyes(missing))
        return quotes

    @staticmethod
    def _build_simulated_quotes(
        symbols: list[str],
        *,
        armed_orders: list[dict[str, Any]],
        open_positions: list[dict[str, Any]],
    ) -> dict[str, Quote]:
        """休市或 --simulate 演練模式：依待命條件單微調模擬現價，演練真實觸發與成交。"""
        now_t = datetime.now(TAIPEI_TZ).strftime("%H:%M:%S")
        armed_by_sym = {str(o.get("symbol") or "").upper(): o for o in armed_orders}
        pos_by_sym = {str(o.get("symbol") or "").upper(): o for o in open_positions}
        out: dict[str, Quote] = {}

        for sym in symbols:
            if sym in armed_by_sym:
                o = armed_by_sym[sym]
                tp = float(o.get("trigger_price") or DEFAULT_REF_PRICES.get(sym, 100.0))
                op = str(o.get("condition_op") or "<=")
                # <= 低接單給略低於觸發價的模擬價；>= 突破單給略高於觸發價的模擬價
                sim_p = round(tp * (0.998 if op == "<=" else 1.002), 2)
                out[sym] = Quote(symbol=sym, price=sim_p, source="SIMULATED_TRIGGER", quote_time=now_t)
            elif sym in pos_by_sym:
                p = pos_by_sym[sym]
                entry = float(p.get("filled_price") or p.get("trigger_price") or 100.0)
                out[sym] = Quote(symbol=sym, price=round(entry * 1.003, 2), source="SIMULATED_HOLD", quote_time=now_t)
            else:
                out[sym] = Quote(
                    symbol=sym,
                    price=DEFAULT_REF_PRICES.get(sym, 100.0),
                    source="SIMULATED_REF",
                    quote_time=now_t,
                )
        return out

    @staticmethod
    def validate_pre_execution(order: OrderRequest) -> None:
        """執行前最後一道硬風控防線：拒絕買單停損價高於或等於當前現價的瞬間秒殺單。"""
        if str(order.side or "").upper() != "BUY":
            return
        cur_price = float(order.price)
        if cur_price <= 0:
            raise SimBrokerRiskError(
                f"SimBroker 風控拒絕成交：買單 {order.symbol}（{order.order_id}）成交價 {cur_price:.2f} 無效"
            )
        if order.stop_loss_price is not None:
            sl = float(order.stop_loss_price)
            if sl <= 0:
                raise SimBrokerRiskError(
                    f"SimBroker 風控拒絕成交：買單 {order.symbol}（{order.order_id}）停損價必須大於 0"
                )
            if sl >= cur_price:
                raise SimBrokerRiskError(
                    f"SimBroker 風控拒絕成交：買單 {order.symbol}（{order.order_id}）停損價（{sl:.2f}）"
                    f"不可高於或等於當前現價（{cur_price:.2f}），拒絕瞬間異常停損單成交"
                )

    def place_order(self, order: OrderRequest) -> FillReport:
        self.validate_pre_execution(order)
        amount = round(float(order.price) * int(order.quantity), 2)
        fee = calc_commission_fee(amount)
        tax = calc_securities_tax(order.symbol, amount) if order.side.upper() == "SELL" else 0
        return FillReport(
            order_id=order.order_id,
            symbol=order.symbol,
            side=order.side.upper(),
            filled_price=round(float(order.price), 2),
            quantity=int(order.quantity),
            fee=fee,
            tax=tax,
            broker_name=self.broker_name,
            mode=self.mode,
            reason=order.reason,
        )
