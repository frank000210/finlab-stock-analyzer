"""本機 Windows PC 自動條件單與台新唯讀即時報價推播執行器（SimBroker，0 筆真單）。"""

from __future__ import annotations

import argparse
import logging
import os
import socket
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

import httpx

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from local_trader.broker_base import BrokerAdapter, OrderRequest, Quote
from local_trader.masterlink_broker import MasterLinkBroker
from local_trader.sim_broker import SimBroker, SimBrokerRiskError
from local_trader.taishin_quote_provider import TaishinQuoteProvider, is_tw_market_open

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("local_trader")

TAIPEI_TZ = timezone(timedelta(hours=8))
DEFAULT_ENV_PATH = Path(r"C:\Users\frank\.gemini\antigravity\scratch\local-trader-config\.env")
DEFAULT_BASE_URL = "https://finlab.43-133-44-216.sslip.io"
DEFAULT_WHITELIST: list[str] = ["0050", "3041", "2498"]


def load_env_file(env_path: Path) -> dict[str, str]:
    loaded: dict[str, str] = {}
    if not env_path.exists():
        return loaded
    for line in env_path.read_text(encoding="utf-8").splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        loaded[k.strip()] = v.strip().strip('"').strip("'")
    return loaded


def resolve_runtime_config(env_file: Optional[Path] = None) -> tuple[str, str, str]:
    path = env_file or Path(os.environ.get("AUTO_TRADE_ENV_FILE") or DEFAULT_ENV_PATH)
    file_vals = load_env_file(path)
    base_url = (
        os.environ.get("FINLAB_BASE_URL")
        or file_vals.get("FINLAB_BASE_URL")
        or DEFAULT_BASE_URL
    ).strip().rstrip("/")
    token = (
        os.environ.get("AUTO_TRADE_EXECUTOR_TOKEN")
        or file_vals.get("AUTO_TRADE_EXECUTOR_TOKEN")
        or ""
    ).strip()
    broker_kind = (
        os.environ.get("LOCAL_TRADER_BROKER")
        or file_vals.get("LOCAL_TRADER_BROKER")
        or "sim"
    ).strip().lower()
    return base_url, token, broker_kind


def check_entry_condition(condition_op: str, current_price: float, trigger_price: float) -> bool:
    if condition_op == "<=":
        return current_price <= trigger_price
    if condition_op == ">=":
        return current_price >= trigger_price
    return False


def check_exit_condition(position: dict[str, Any], current_price: float) -> Optional[str]:
    sl = position.get("stop_loss_price")
    tp = position.get("take_profit_price")
    if sl is not None and float(sl) > 0 and current_price <= float(sl):
        return "STOP_LOSS"
    if tp is not None and float(tp) > 0 and current_price >= float(tp):
        return "TAKE_PROFIT"
    return None


class CloudAutoTradeClient:
    """與 FinLab 雲端執行器 API 通訊（僅用 X-Executor-Token，嚴禁印出 Token）。"""

    def __init__(self, base_url: str, executor_token: str, timeout: float = 10.0) -> None:
        if not executor_token:
            raise ValueError("AUTO_TRADE_EXECUTOR_TOKEN 未設定，無法連線雲端執行器介面")
        self.base_url = base_url.rstrip("/")
        self._headers = {
            "X-Executor-Token": executor_token,
            "Content-Type": "application/json",
        }
        self.timeout = timeout

    def send_heartbeat(self, host: str, broker_name: str, mode: str, note: str = "") -> dict[str, Any]:
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(
                f"{self.base_url}/api/v1/auto-trade/executor/heartbeat",
                headers=self._headers,
                json={"host": host, "broker_name": broker_name, "mode": mode, "note": note},
            )
            resp.raise_for_status()
            return resp.json()["data"]

    def get_armed(self) -> dict[str, Any]:
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.get(
                f"{self.base_url}/api/v1/auto-trade/executor/armed",
                headers=self._headers,
            )
            resp.raise_for_status()
            return resp.json()["data"]

    def push_quotes(
        self,
        *,
        quotes: list[dict[str, Any]],
        runner_mode: str = "SIMULATION",
        market_open: bool = False,
        pushed_at: Optional[str] = None,
        host: Optional[str] = None,
    ) -> dict[str, Any]:
        ts = pushed_at or datetime.now(TAIPEI_TZ).isoformat(timespec="seconds")
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(
                f"{self.base_url}/api/v1/auto-trade/quotes/push",
                headers=self._headers,
                json={
                    "quotes": quotes,
                    "runner_mode": runner_mode,
                    "market_open": bool(market_open),
                    "pushed_at": ts,
                    "host": host or socket.gethostname(),
                },
            )
            resp.raise_for_status()
            return resp.json()["data"]

    def report_fill(
        self,
        *,
        order_id: str,
        event: str,
        price: float,
        broker_name: str,
        mode: str,
        reason: str = "",
    ) -> dict[str, Any]:
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(
                f"{self.base_url}/api/v1/auto-trade/executor/report-fill",
                headers=self._headers,
                json={
                    "order_id": order_id,
                    "event": event,
                    "price": price,
                    "reason": reason,
                    "broker_name": broker_name,
                    "mode": mode,
                },
            )
            resp.raise_for_status()
            return resp.json()["data"]


def run_cycle(
    *,
    api_client: CloudAutoTradeClient,
    broker: BrokerAdapter,
    simulate: bool = False,
    host_name: Optional[str] = None,
    quote_source: str = "mock",
    quote_provider: Optional[TaishinQuoteProvider] = None,
    default_symbols: Optional[list[str]] = None,
) -> dict[str, Any]:
    """執行單輪心跳、抓台新唯讀報價並推播雲端、拉取待命單、檢查進場與停損/停利平倉。"""
    host = host_name or socket.gethostname()
    source_kind = str(quote_source or "mock").strip().lower()
    broker_label = (
        f"{broker.broker_name} (Taishin ReadOnly)"
        if source_kind == "taishin"
        else broker.broker_name
    )
    hb = api_client.send_heartbeat(
        host=host,
        broker_name=broker_label,
        mode=broker.mode,
        note="taishin_readonly" if source_kind == "taishin" else ("simulate" if simulate else "poll"),
    )
    paused = bool(hb.get("paused"))

    armed_payload = api_client.get_armed()
    paused = paused or bool(armed_payload.get("paused"))
    armed_orders: list[dict[str, Any]] = [] if paused else (armed_payload.get("orders") or [])
    open_positions: list[dict[str, Any]] = [] if paused else (armed_payload.get("open_positions") or [])

    whitelist_syms = list(default_symbols or armed_payload.get("whitelist") or DEFAULT_WHITELIST)
    order_syms = [
        str(o.get("symbol") or "").upper()
        for o in (armed_orders + open_positions)
        if o.get("symbol")
    ]

    pushed_quotes: list[dict[str, Any]] = []
    quotes: dict[str, Quote] = {}

    if source_kind == "taishin":
        provider = quote_provider or TaishinQuoteProvider()
        taishin_syms: list[str] = []
        for s in whitelist_syms + order_syms:
            sym = str(s or "").strip().upper()
            if sym and sym not in taishin_syms:
                taishin_syms.append(sym)
        rich_quotes, taishin_quote_map = provider.fetch_quotes(taishin_syms)
        if rich_quotes:
            push_res = api_client.push_quotes(
                quotes=rich_quotes,
                runner_mode=broker.mode,
                market_open=is_tw_market_open(),
                host=host,
            )
            pushed_quotes = push_res.get("quotes") or rich_quotes
            summary_parts = [
                f"{q['symbol']}={q.get('last_price') or q.get('close_price')} ({q.get('change_percent')}%)"
                for q in rich_quotes
            ]
            logger.info("📡 已推播台新唯讀報價（%d 檔）：%s", len(rich_quotes), " | ".join(summary_parts))
        quotes = taishin_quote_map

    if paused:
        logger.warning("🛑 緊急煞車啟動中，已完成行情同步但略過本輪模擬條件檢查")
        return {"paused": True, "filled": [], "closed": [], "pushed_quotes": pushed_quotes}

    watch_syms = sorted(set(order_syms))
    if not watch_syms:
        logger.info("心跳正常（%s）：目前無 ARMED 待命單或未平倉部位", broker_label)
        return {"paused": False, "filled": [], "closed": [], "pushed_quotes": pushed_quotes}

    if source_kind != "taishin":
        quotes = broker.get_quotes(
            watch_syms,
            simulate=simulate,
            armed_orders=armed_orders,
            open_positions=open_positions,
        )

    filled_results: list[dict[str, Any]] = []
    closed_results: list[dict[str, Any]] = []
    rejected_results: list[dict[str, Any]] = []

    for order in armed_orders:
        sym = str(order.get("symbol") or "").upper()
        q = quotes.get(sym)
        if not q:
            continue
        cond = str(order.get("condition_op") or "<=")
        trig = float(order.get("trigger_price") or 0)
        if check_entry_condition(cond, q.price, trig):
            sl_raw = order.get("stop_loss_price")
            tp_raw = order.get("take_profit_price")
            try:
                report = broker.place_order(
                    OrderRequest(
                        order_id=order["order_id"],
                        symbol=sym,
                        side=str(order.get("side") or "BUY"),
                        quantity=int(order["quantity"]),
                        price=q.price,
                        reason=f"{cond} {trig} 觸發",
                        stop_loss_price=float(sl_raw) if sl_raw is not None else None,
                        take_profit_price=float(tp_raw) if tp_raw is not None else None,
                        trigger_price=trig,
                        condition_op=cond,
                    )
                )
            except SimBrokerRiskError as exc:
                logger.warning("🛡️ %s", exc)
                rejected_results.append(
                    {
                        "order_id": order["order_id"],
                        "symbol": sym,
                        "price": q.price,
                        "stop_loss_price": sl_raw,
                        "reason": str(exc),
                    }
                )
                continue
            res = api_client.report_fill(
                order_id=report.order_id,
                event="FILL",
                price=report.filled_price,
                broker_name=report.broker_name,
                mode=report.mode,
                reason=report.reason,
            )
            filled_results.append(res)
            logger.info("✅ 模擬進場成交：%s %s 股 @ %.2f（%s）", sym, report.quantity, report.filled_price, q.source)

    for pos in open_positions:
        sym = str(pos.get("symbol") or "").upper()
        q = quotes.get(sym)
        if not q:
            continue
        exit_reason = check_exit_condition(pos, q.price)
        if exit_reason:
            report = broker.place_order(
                OrderRequest(
                    order_id=pos["order_id"],
                    symbol=sym,
                    side="SELL",
                    quantity=int(pos["quantity"]),
                    price=q.price,
                    reason=exit_reason,
                )
            )
            res = api_client.report_fill(
                order_id=report.order_id,
                event="CLOSE",
                price=report.filled_price,
                broker_name=report.broker_name,
                mode=report.mode,
                reason=exit_reason,
            )
            closed_results.append(res)
            logger.info("🔔 模擬平倉（%s）：%s %s 股 @ %.2f", exit_reason, sym, report.quantity, report.filled_price)

    return {
        "paused": False,
        "filled": filled_results,
        "closed": closed_results,
        "rejected": rejected_results,
        "pushed_quotes": pushed_quotes,
    }


def build_broker(kind: str) -> BrokerAdapter:
    if kind == "masterlink":
        return MasterLinkBroker(confirm_live_trading=False)
    return SimBroker()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="FinLab 本機 Windows PC 模擬條件單與台新唯讀報價推播執行器")
    parser.add_argument("--mode", choices=["sim"], default="sim", help="執行模式（第一期硬鎖定 sim 模擬倉，0 筆真單）")
    parser.add_argument(
        "--quote-source",
        choices=["taishin", "mock"],
        default="mock",
        help="報價來源：taishin（台新 Nova API 100%% 唯讀）或 mock（公開報價／演練）",
    )
    parser.add_argument("--loop", action="store_true", help="持續輪詢執行（未帶 --once 時預設即為持續輪詢）")
    parser.add_argument("--once", action="store_true", help="僅執行一輪心跳、推播與監看後結束")
    parser.add_argument("--simulate", action="store_true", help="演練模式（休市期間模擬價格觸發測試）")
    parser.add_argument(
        "--interval",
        type=int,
        default=None,
        help="輪詢間隔秒數（未指定時：taishin 盤中 10 秒／盤後 60 秒；mock 5 秒）",
    )
    parser.add_argument("--symbols", type=str, default="", help="選填：指定監看代號（逗號分隔，如 0050,3041,2498）")
    parser.add_argument("--broker", choices=["sim", "masterlink"], default=None, help="下單引擎（預設 sim）")
    parser.add_argument("--env-file", type=Path, default=None, help="自訂設定檔路徑（預設 repo 外 local-trader-config/.env）")
    args = parser.parse_args(argv)

    base_url, token, env_broker = resolve_runtime_config(args.env_file)
    broker = build_broker(args.broker or env_broker)
    api_client = CloudAutoTradeClient(base_url=base_url, executor_token=token)
    quote_provider = TaishinQuoteProvider() if args.quote_source == "taishin" else None
    custom_symbols = [s.strip().upper() for s in args.symbols.split(",") if s.strip()] or None

    logger.info(
        "啟動本機執行器：target=%s broker=%s mode=%s quote_source=%s simulate=%s",
        base_url,
        broker.broker_name,
        broker.mode,
        args.quote_source,
        args.simulate,
    )

    while True:
        try:
            run_cycle(
                api_client=api_client,
                broker=broker,
                simulate=args.simulate,
                quote_source=args.quote_source,
                quote_provider=quote_provider,
                default_symbols=custom_symbols,
            )
        except KeyboardInterrupt:
            logger.info("使用者中斷，安全退出")
            return 0
        except Exception as exc:
            logger.error("輪詢發生例外：%s", exc)
        if args.once:
            return 0
        if args.interval is not None:
            sleep_sec = max(1, args.interval)
        elif quote_provider is not None:
            sleep_sec = quote_provider.recommended_interval()
        else:
            sleep_sec = 5
        time.sleep(sleep_sec)


if __name__ == "__main__":
    raise SystemExit(main())
