"""local_trader 模擬執行器與 BrokerAdapter 熱插拔單元測試。"""

from __future__ import annotations

import sys
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from local_trader.broker_base import OrderRequest
from local_trader.masterlink_broker import MasterLinkBroker
from local_trader.runner import check_entry_condition, check_exit_condition, run_cycle
from local_trader.sim_broker import (
    SimBroker,
    SimBrokerRiskError,
    calc_commission_fee,
    calc_securities_tax,
    parse_cnyes_quotes,
    parse_mis_quotes,
)
from local_trader.taishin_quote_provider import (
    TAIPEI_TZ,
    TaishinQuoteProvider,
    is_tw_market_open,
    parse_taishin_quote,
)


class _FakeApiClient:
    def __init__(
        self,
        *,
        paused: bool = False,
        armed: list[dict] | None = None,
        positions: list[dict] | None = None,
        whitelist: list[str] | None = None,
    ):
        self.paused = paused
        self.armed = list(armed or [])
        self.positions = list(positions or [])
        self.whitelist = list(whitelist or ["0050", "3041", "2498"])
        self.heartbeats: list[dict] = []
        self.reports: list[dict] = []
        self.pushed_payloads: list[dict] = []

    def send_heartbeat(self, host: str, broker_name: str, mode: str, note: str = "") -> dict:
        self.heartbeats.append({"host": host, "broker_name": broker_name, "mode": mode, "note": note})
        return {"ok": True, "paused": self.paused}

    def get_armed(self) -> dict:
        return {
            "paused": self.paused,
            "whitelist": list(self.whitelist),
            "orders": [] if self.paused else list(self.armed),
            "open_positions": [] if self.paused else list(self.positions),
        }

    def push_quotes(
        self,
        *,
        quotes: list[dict],
        runner_mode: str = "SIMULATION",
        market_open: bool = False,
        pushed_at: str | None = None,
        host: str | None = None,
    ) -> dict:
        rec = {
            "quotes": quotes,
            "runner_mode": runner_mode,
            "market_open": market_open,
            "pushed_at": pushed_at,
            "host": host,
        }
        self.pushed_payloads.append(rec)
        return {"ok": True, "count": len(quotes), "quotes": quotes}

    def report_fill(self, *, order_id: str, event: str, price: float, broker_name: str, mode: str, reason: str = "") -> dict:
        rec = {
            "order_id": order_id,
            "event": event,
            "price": price,
            "broker_name": broker_name,
            "mode": mode,
            "reason": reason,
        }
        self.reports.append(rec)
        return rec


class TestSimBrokerAndRunner(unittest.TestCase):
    def test_fee_and_tax_rates(self):
        self.assertEqual(calc_commission_fee(10_000), 20)
        self.assertEqual(calc_commission_fee(100_000), 142)
        self.assertEqual(calc_securities_tax("0050", 100_000), 100)
        self.assertEqual(calc_securities_tax("2498", 100_000), 300)

    def test_parse_mis_and_cnyes_quotes(self):
        mis = parse_mis_quotes([
            {"c": "0050", "z": "195.20", "t": "10:05:00", "v": "15000"},
            {"c": "3041", "z": "-", "b": "28.10_28.05_", "t": "10:05:00", "v": "500"},
        ])
        self.assertEqual(mis["0050"].price, 195.2)
        self.assertEqual(mis["3041"].price, 28.1)

        cnyes = parse_cnyes_quotes({"statusCode": 200, "data": [{"0": "TWS:2498:STOCK", "6": 46.55}]})
        self.assertEqual(cnyes["2498"].price, 46.55)

    def test_condition_and_exit_checks(self):
        self.assertTrue(check_entry_condition("<=", 194.5, 195.0))
        self.assertFalse(check_entry_condition("<=", 195.5, 195.0))
        self.assertTrue(check_entry_condition(">=", 29.0, 28.8))
        self.assertEqual(
            check_exit_condition({"stop_loss_price": 188.0, "take_profit_price": 205.0}, 187.5),
            "STOP_LOSS",
        )
        self.assertEqual(
            check_exit_condition({"stop_loss_price": 188.0, "take_profit_price": 205.0}, 205.5),
            "TAKE_PROFIT",
        )
        self.assertIsNone(
            check_exit_condition({"stop_loss_price": 188.0, "take_profit_price": 205.0}, 196.0)
        )

    def test_masterlink_safety_lock(self):
        ml = MasterLinkBroker(confirm_live_trading=False)
        with self.assertRaises(NotImplementedError):
            ml.get_quotes(["0050"])
        with self.assertRaises(NotImplementedError):
            ml.place_order(OrderRequest(order_id="1", symbol="0050", side="BUY", quantity=100, price=195.0))

    def test_run_cycle_simulate_triggers_fill_and_respects_kill_switch(self):
        broker = SimBroker()
        armed = [{
            "order_id": "AT-1",
            "symbol": "0050",
            "side": "BUY",
            "condition_op": "<=",
            "trigger_price": 195.0,
            "quantity": 400,
        }]
        api = _FakeApiClient(paused=False, armed=armed)
        res = run_cycle(api_client=api, broker=broker, simulate=True, host_name="TEST-PC")
        self.assertFalse(res["paused"])
        self.assertEqual(len(res["filled"]), 1)
        self.assertEqual(api.reports[0]["event"], "FILL")
        self.assertLessEqual(api.reports[0]["price"], 195.0)

        # 煞車啟動時不送單
        api_paused = _FakeApiClient(paused=True, armed=armed)
        res_paused = run_cycle(api_client=api_paused, broker=broker, simulate=True, host_name="TEST-PC")
        self.assertTrue(res_paused["paused"])
        self.assertEqual(len(api_paused.reports), 0)

    def test_parse_taishin_quote_and_market_hours(self):
        raw = {
            "date": "2026-12-31",
            "symbol": "0050",
            "name": "元大台灣50",
            "referencePrice": 90.8,
            "lastPrice": 91.5,
            "closePrice": 91.5,
            "change": 0.7,
            "changePercent": 0.77,
            "total": {"tradeVolume": 21500},
            "bids": [{"price": 91.45, "size": 120}],
            "asks": [{"price": 91.5, "size": 85}],
            "lastUpdated": 1798695000000000,
        }
        parsed = parse_taishin_quote(raw, "0050")
        self.assertIsNotNone(parsed)
        self.assertEqual(parsed["symbol"], "0050")
        self.assertEqual(parsed["name"], "元大台灣50")
        self.assertEqual(parsed["last_price"], 91.5)
        self.assertEqual(parsed["total_volume"], 21500)
        self.assertEqual(parsed["bid_price"], 91.45)
        self.assertEqual(parsed["ask_price"], 91.5)
        self.assertEqual(parsed["source"], "TAISHIN_NOVA_READONLY")
        self.assertIsNone(parse_taishin_quote({}, "0050"))

        # 盤中 10:30（週四）vs 盤後 15:00（週四）vs 週六
        self.assertTrue(is_tw_market_open(datetime(2026, 12, 31, 10, 30, tzinfo=TAIPEI_TZ)))
        self.assertFalse(is_tw_market_open(datetime(2026, 12, 31, 15, 0, tzinfo=TAIPEI_TZ)))
        self.assertFalse(is_tw_market_open(datetime(2026, 12, 26, 10, 30, tzinfo=TAIPEI_TZ)))

    def test_taishin_provider_and_runner_push_and_sim_trigger(self):
        fake_quotes_data = {
            "0050": {
                "date": "2026-12-31",
                "symbol": "0050",
                "name": "元大台灣50",
                "referencePrice": 91.0,
                "lastPrice": 90.2,
                "closePrice": 90.2,
                "change": -0.8,
                "changePercent": -0.88,
                "total": {"tradeVolume": 18000},
                "bids": [{"price": 90.15}],
                "asks": [{"price": 90.2}],
            },
            "3041": {
                "date": "2026-12-31",
                "symbol": "3041",
                "name": "揚智",
                "referencePrice": 28.4,
                "lastPrice": 26.0,
                "closePrice": 26.0,
                "change": -2.4,
                "changePercent": -8.45,
                "total": {"tradeVolume": 4200},
            },
            "2498": {},  # 測試空值安全跳過不崩潰
        }

        class _FakeTaishinSDK:
            def __init__(self):
                self.logged_in = False
                self.realtime_ready = False
                self.marketdata = SimpleNamespace(
                    rest_client=SimpleNamespace(
                        stock=SimpleNamespace(
                            intraday=SimpleNamespace(quote=self._quote)
                        )
                    )
                )

            def login(self, pid, pwd, cert_path, cert_pass):
                self.logged_in = True
                return [SimpleNamespace(account="0001234")]

            def get_market_time(self, acc, date_str):
                return {"date": date_str}

            def init_realtime(self, acc):
                self.realtime_ready = True

            def _quote(self, symbol: str):
                return fake_quotes_data.get(symbol)

        provider = TaishinQuoteProvider(
            sdk_factory=_FakeTaishinSDK,
            credentials_loader=lambda: {
                "personal_id": "A100000000",
                "password": "dummy",
                "cert_path": "dummy.pfx",
                "cert_pass": "dummy",
            },
        )
        armed = [{
            "order_id": "AT-0050",
            "symbol": "0050",
            "side": "BUY",
            "condition_op": "<=",
            "trigger_price": 90.5,
            "quantity": 1000,
        }]
        positions = [{
            "order_id": "AT-3041",
            "symbol": "3041",
            "side": "BUY",
            "filled_price": 28.4,
            "stop_loss_price": 26.5,
            "take_profit_price": 32.0,
            "quantity": 2000,
        }]
        api = _FakeApiClient(paused=False, armed=armed, positions=positions)
        broker = SimBroker()

        res = run_cycle(
            api_client=api,
            broker=broker,
            quote_source="taishin",
            quote_provider=provider,
            host_name="FRANK-HOME-PC",
        )
        # 驗證 2 檔有效報價已推播（2498 空值被安全略過，不崩潰）
        self.assertEqual(len(api.pushed_payloads), 1)
        pushed = api.pushed_payloads[0]
        self.assertEqual(pushed["runner_mode"], "SIMULATION")
        self.assertEqual([q["symbol"] for q in pushed["quotes"]], ["0050", "3041"])
        # 驗證以台新真實價格驅動 SimBroker：0050 低接成交、3041 觸及停損平倉（全程模擬倉）
        self.assertEqual(len(res["filled"]), 1)
        self.assertEqual(res["filled"][0]["order_id"], "AT-0050")
        self.assertEqual(res["filled"][0]["price"], 90.2)
        self.assertEqual(len(res["closed"]), 1)
        self.assertEqual(res["closed"][0]["order_id"], "AT-3041")
        self.assertEqual(res["closed"][0]["reason"], "STOP_LOSS")

    def test_sim_broker_blocks_stop_loss_above_or_equal_current_price(self):
        broker = SimBroker()
        # 1) 停損價 42.92 > 現價 32.65 -> 必拋 SimBrokerRiskError 拒絕成交
        with self.assertRaises(SimBrokerRiskError) as ctx_gt:
            broker.place_order(
                OrderRequest(
                    order_id="AT-BAD-2498",
                    symbol="2498",
                    side="BUY",
                    quantity=2000,
                    price=32.65,
                    stop_loss_price=42.92,
                    trigger_price=46.22,
                    condition_op="<=",
                )
            )
        self.assertIn("不可高於或等於當前現價", str(ctx_gt.exception))

        # 2) 停損價 == 現價 -> 同樣攔截
        with self.assertRaises(SimBrokerRiskError):
            broker.place_order(
                OrderRequest(
                    order_id="AT-EQ-3041",
                    symbol="3041",
                    side="BUY",
                    quantity=1000,
                    price=17.75,
                    stop_loss_price=17.75,
                )
            )

        # 3) 正常買單（停損 30.50 < 現價 32.65）-> 放行成交
        ok_fill = broker.place_order(
            OrderRequest(
                order_id="AT-OK-2498",
                symbol="2498",
                side="BUY",
                quantity=2000,
                price=32.65,
                stop_loss_price=30.50,
            )
        )
        self.assertEqual(ok_fill.filled_price, 32.65)

        # 4) 端到端 run_cycle：2498 舊異常單被 SimBroker 擋下不回報成交，0050 正常單順利成交
        fake_quotes_data = {
            "2498": {"date": "2027-01-01", "symbol": "2498", "name": "宏達電", "lastPrice": 32.65, "closePrice": 32.65},
            "0050": {"date": "2027-01-01", "symbol": "0050", "name": "元大台灣50", "lastPrice": 90.20, "closePrice": 90.20},
        }

        class _FakeTaishinSDK:
            def __init__(self):
                self.marketdata = SimpleNamespace(
                    rest_client=SimpleNamespace(
                        stock=SimpleNamespace(intraday=SimpleNamespace(quote=lambda symbol: fake_quotes_data.get(symbol)))
                    )
                )

            def login(self, pid, pwd, cert_path, cert_pass):
                return [SimpleNamespace(account="0001234")]

            def get_market_time(self, acc, date_str):
                return {"date": date_str}

            def init_realtime(self, acc):
                return None

        provider = TaishinQuoteProvider(
            sdk_factory=_FakeTaishinSDK,
            credentials_loader=lambda: {
                "personal_id": "A100000000",
                "password": "dummy",
                "cert_path": "dummy.pfx",
                "cert_pass": "dummy",
            },
        )
        armed = [
            {
                "order_id": "AT-BAD-2498",
                "symbol": "2498",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 46.22,
                "stop_loss_price": 42.92,
                "quantity": 2000,
            },
            {
                "order_id": "AT-OK-0050",
                "symbol": "0050",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 90.50,
                "stop_loss_price": 86.00,
                "quantity": 1000,
            },
        ]
        api = _FakeApiClient(paused=False, armed=armed, whitelist=["0050", "2498"])
        res = run_cycle(
            api_client=api,
            broker=broker,
            quote_source="taishin",
            quote_provider=provider,
            host_name="TEST-PC",
        )
        self.assertEqual([f["order_id"] for f in res["filled"]], ["AT-OK-0050"])
        self.assertEqual(len(res["rejected"]), 1)
        self.assertEqual(res["rejected"][0]["order_id"], "AT-BAD-2498")
        self.assertIn("不可高於或等於當前現價", res["rejected"][0]["reason"])
        self.assertEqual([r["order_id"] for r in api.reports], ["AT-OK-0050"])


if __name__ == "__main__":
    unittest.main()
