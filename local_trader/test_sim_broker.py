"""local_trader 模擬執行器與 BrokerAdapter 熱插拔單元測試。"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from local_trader.broker_base import OrderRequest
from local_trader.masterlink_broker import MasterLinkBroker
from local_trader.runner import check_entry_condition, check_exit_condition, run_cycle
from local_trader.sim_broker import (
    SimBroker,
    calc_commission_fee,
    calc_securities_tax,
    parse_cnyes_quotes,
    parse_mis_quotes,
)


class _FakeApiClient:
    def __init__(self, *, paused: bool = False, armed: list[dict] | None = None, positions: list[dict] | None = None):
        self.paused = paused
        self.armed = list(armed or [])
        self.positions = list(positions or [])
        self.heartbeats: list[dict] = []
        self.reports: list[dict] = []

    def send_heartbeat(self, host: str, broker_name: str, mode: str, note: str = "") -> dict:
        self.heartbeats.append({"host": host, "broker_name": broker_name, "mode": mode, "note": note})
        return {"ok": True, "paused": self.paused}

    def get_armed(self) -> dict:
        return {
            "paused": self.paused,
            "orders": [] if self.paused else list(self.armed),
            "open_positions": [] if self.paused else list(self.positions),
        }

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


if __name__ == "__main__":
    unittest.main()
