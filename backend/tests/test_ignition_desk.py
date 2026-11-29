"""四關看盤台（Ignition Desk）後端運算與 API 測試。"""

from __future__ import annotations

import unittest
from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app.analysis import ignition_desk as ig
from app.main import app


def _make_df(closes, highs=None, lows=None, vols=None, start="2025-10-01"):
    d0 = date.fromisoformat(start)
    rows = []
    for i, c in enumerate(closes):
        hi = float(highs[i]) if highs is not None else float(c) * 1.01
        lo = float(lows[i]) if lows is not None else float(c) * 0.99
        vo = int(vols[i]) if vols is not None else 2_000_000
        rows.append({
            "date": (d0 + timedelta(days=i)).isoformat(),
            "open": float(c),
            "high": hi,
            "low": lo,
            "close": float(c),
            "volume": vo,
        })
    df = pd.DataFrame(rows)
    df["date"] = pd.to_datetime(df["date"])
    return df


class TestIgnitionDeskMath(unittest.TestCase):
    def test_ssl_channel_bull_flip(self):
        # 前 15 根壓低在 10 附近，後 10 根明顯突破均價通道翻多
        closes = [10.0] * 15 + [10.6, 10.9, 11.2, 11.4, 11.5]
        highs = [10.2] * 15 + [10.8, 11.0, 11.3, 11.5, 11.6]
        lows = [9.8] * 15 + [10.4, 10.7, 11.0, 11.2, 11.3]
        df = _make_df(closes, highs=highs, lows=lows)
        ssl = ig.compute_ssl_channel(df, period=10)
        self.assertEqual(int(ssl["hlv"].iloc[-1]), 1)
        self.assertTrue(bool(ssl["ssl_flip_bull"].any()))

    def test_qqe_mod_momentum_states(self):
        # 先橫盤震盪建立布林基準線，再放量轉折上攻 → 藍柱多頭；反轉急跌 → 深灰空頭
        base = [10.0 + (0.15 if i % 2 == 0 else -0.15) for i in range(50)]
        up = base + [10.2 + i * 0.35 for i in range(15)]
        qqe_up = ig.compute_qqe_mod(pd.Series(up))
        self.assertEqual(str(qqe_up["qqe_state"].iloc[-1]), "bull")
        self.assertEqual(str(qqe_up["qqe_label"].iloc[-1]), "藍柱多頭")

        down = base + [9.8 - i * 0.35 for i in range(15)]
        qqe_dn = ig.compute_qqe_mod(pd.Series(down))
        self.assertEqual(str(qqe_dn["qqe_state"].iloc[-1]), "bear")

    def test_evaluate_four_gates_matches_image2_box_and_stop(self):
        # 建構先高後低（高檔 28 元回檔至近 30 日 10.10~11.65 箱型、最新收盤 11.15）
        closes = [28.0] + [18.0 - i * 0.1 for i in range(60)] + [10.8] * 29 + [11.15]
        highs = [28.0] + [18.2 - i * 0.1 for i in range(60)] + [11.65] + [11.4] * 28 + [11.35]
        lows = [27.5] + [17.8 - i * 0.1 for i in range(60)] + [10.10] + [10.3] * 28 + [10.95]
        df = _make_df(closes, highs=highs, lows=lows, vols=[2_762_000] * len(closes))

        ev = ig.evaluate_four_gates(df, chip_info={"whale_400_change_pct": 2.16, "inst_buy_days_20d": 9})
        self.assertAlmostEqual(ev["box_support"], 10.10, places=2)
        self.assertAlmostEqual(ev["box_resistance"], 11.65, places=2)
        self.assertAlmostEqual(ev["stop_price"], 9.90, places=2)
        self.assertAlmostEqual(ev["safe_buy_cap"], 11.00, places=2)
        self.assertEqual(ev["avg_vol_lots"], 2762)
        self.assertTrue(ev["gates"][0]["passed"])
        self.assertTrue(ev["gates"][1]["passed"])
        self.assertIn("400張大戶 +2.16%", ev["gates"][1]["detail"])
        self.assertIn("20日法人買超 9天", ev["gates"][1]["detail"])

    def test_missing_chip_data_does_not_crash(self):
        closes = [25.0] + [12.0] * 60
        df = _make_df(closes)
        ev = ig.evaluate_four_gates(df, chip_info=None)
        self.assertFalse(ev["gates"][1]["passed"])
        self.assertEqual(ev["gates"][1]["detail"], "尚無籌碼資料")


class TestIgnitionDeskApi(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        closes = [28.0] + [16.0 - i * 0.05 for i in range(60)] + [10.5 + (i % 4) * 0.15 for i in range(29)] + [11.15]
        highs = [28.0] + [16.2 - i * 0.05 for i in range(60)] + [11.65] + [11.2] * 28 + [11.35]
        lows = [27.5] + [15.8 - i * 0.05 for i in range(60)] + [10.10] + [10.2] * 28 + [10.90]
        self.fake_df = _make_df(closes, highs=highs, lows=lows, vols=[2_762_000] * len(closes))

    def test_scan_and_detail_endpoints(self):
        fake_market = {
            "taiex": {"label": "加權", "symbol": "^TWII", "close": 39308.0, "change_pct": 0.4},
            "tpex": {"label": "櫃買", "symbol": "^TWOII", "close": 285.77, "change_pct": -1.4},
            "regime": "defense",
            "badge": "空頭警戒・建議風險 ≤ 1%",
            "suggested_risk_pct": 1.0,
            "tone": "bear",
        }
        with (
            patch.object(ig.StockPriceCrawler, "get_price", new=AsyncMock(return_value=self.fake_df)),
            patch.object(ig, "_fetch_chip_info", new=AsyncMock(return_value={"whale_400_change_pct": 2.16, "inst_buy_days_20d": 9})),
            patch.object(ig, "_fetch_stock_name_map", new=AsyncMock(return_value={"5521": "工信", "2548": "華固"})),
            patch.object(ig, "fetch_market_bar", new=AsyncMock(return_value=fake_market)),
        ):
            r1 = self.client.get("/api/v1/ignition-desk/scan?symbols=5521,2548&force=true")
            self.assertEqual(r1.status_code, 200)
            body1 = r1.json()["data"]
            self.assertEqual(body1["market"]["taiex"]["close"], 39308.0)
            self.assertEqual(body1["funnel"]["active"], 2)
            self.assertEqual(len(body1["items"]), 2)
            self.assertEqual(body1["items"][0]["name"], "工信")

            r2 = self.client.get("/api/v1/ignition-desk/detail/5521?period=1d&force=true")
            self.assertEqual(r2.status_code, 200)
            body2 = r2.json()["data"]
            self.assertEqual(body2["symbol"], "5521")
            self.assertEqual(len(body2["chart"]["candles"]), len(self.fake_df))
            self.assertEqual(len(body2["chart"]["qqe"]), len(self.fake_df))
            self.assertEqual(len(body2["gates"]), 4)


if __name__ == "__main__":
    unittest.main()
