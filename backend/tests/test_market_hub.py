"""大盤一頁通（Market Hub）與個股深度情資（Ignition Extras）單元與 API 測試。"""

from __future__ import annotations

import unittest
from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

import pandas as pd
from fastapi.testclient import TestClient

from app.analysis import ignition_desk as ig
from app.analysis import market_hub as mh
from app.main import app


class TestMarketHubParsers(unittest.TestCase):
    def test_parse_twse_fmtqik(self):
        payload = {
            "stat": "OK",
            "data": [
                ["115/11/26", "7,500,000", "520,000,000,000", "2,100,000", "39,151.81", "-40.10"],
                ["115/11/27", "8,674,737", "694,660,790,531", "3,317,924", "39,308.08", "156.27"],
            ],
        }
        rows = mh.parse_twse_fmtqik(payload)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[-1]["date"], "2026-11-27")
        self.assertEqual(rows[-1]["close"], 39308.08)
        self.assertEqual(rows[-1]["change"], 156.27)
        self.assertGreater(rows[-1]["change_pct"], 0)
        self.assertEqual(rows[-1]["amount_yi"], 6946.6)

    def test_parse_twse_bfi82u(self):
        payload = {
            "stat": "OK",
            "data": [
                ["自營商(自行買賣)", "1", "1", "2,031,596,645"],
                ["自營商(避險)", "1", "1", "-2,226,674,999"],
                ["投信", "1", "1", "8,520,616,411"],
                ["外資及陸資(不含外資自營商)", "1", "1", "-29,628,066,640"],
                ["外資自營商", "0", "0", "0"],
                ["合計", "1", "1", "-21,302,528,583"],
            ],
        }
        row = mh.parse_twse_bfi82u("2026-11-27", payload)
        self.assertIsNotNone(row)
        self.assertAlmostEqual(row["foreign_yi"], -296.28, places=2)
        self.assertAlmostEqual(row["trust_yi"], 85.21, places=2)
        self.assertAlmostEqual(row["dealer_yi"], -1.95, places=2)
        self.assertAlmostEqual(row["total_yi"], -213.03, places=2)

    def test_parse_twse_exdiv_and_upcoming_calendar(self):
        today = date(2026, 11, 29)
        raw = [
            {"Date": "1151208", "Code": "00400A", "Name": "主動國泰動能高息", "Exdividend": "息", "CashDividend": "0.55"},
            {"Date": "1160215", "Code": "2330", "Name": "台積電", "Exdividend": "息", "CashDividend": "4.5"},
        ]
        ex = mh.parse_twse_exdiv(raw, today, horizon_days=30)
        self.assertEqual(len(ex), 1)
        self.assertEqual(ex[0]["date"], "2026-12-08")
        self.assertEqual(ex[0]["cash_dividend"], 0.55)

        cal = mh.build_upcoming_calendar(today, ex, horizon_days=30)
        self.assertIsNotNone(cal["revenue_deadline"])
        self.assertEqual(cal["revenue_deadline"]["date"], "2026-12-10")
        self.assertTrue(any(ev["category"] == "futures_settlement" for ev in cal["events"]))

    def test_compute_index_levels_and_futures_5d(self):
        bars = [
            {"date": (date(2026, 6, 1) + timedelta(days=i)).isoformat(), "close": 38000 + (i % 10) * 100 + i * 5, "change": 10, "change_pct": 0.1, "amount_yi": 4500}
            for i in range(65)
        ]
        lv = mh.compute_index_levels(bars)
        self.assertEqual(lv["close"], bars[-1]["close"])
        self.assertIsNotNone(lv["nearest_resistance"])
        self.assertIsNotNone(lv["nearest_support"])
        self.assertTrue(len(lv["levels"]) >= 6)

        fdf = pd.DataFrame([
            {"date": "2026-11-26", "institutional_investors": "外資", "long_open_interest_balance_volume": 25000, "short_open_interest_balance_volume": 65000, "long_open_interest_balance_amount": 1.2e8, "short_open_interest_balance_amount": 3.0e8},
            {"date": "2026-11-26", "institutional_investors": "投信", "long_open_interest_balance_volume": 30000, "short_open_interest_balance_volume": 10000},
            {"date": "2026-11-26", "institutional_investors": "自營商", "long_open_interest_balance_volume": 15000, "short_open_interest_balance_volume": 12000},
            {"date": "2026-11-27", "institutional_investors": "外資", "long_open_interest_balance_volume": 26000, "short_open_interest_balance_volume": 63000, "long_open_interest_balance_amount": 1.3e8, "short_open_interest_balance_amount": 2.9e8},
            {"date": "2026-11-27", "institutional_investors": "投信", "long_open_interest_balance_volume": 31000, "short_open_interest_balance_volume": 10000},
            {"date": "2026-11-27", "institutional_investors": "自營商", "long_open_interest_balance_volume": 14000, "short_open_interest_balance_volume": 12500},
        ])
        fut = mh.summarize_futures_5d(fdf)
        self.assertEqual(len(fut["days"]), 2)
        self.assertEqual(fut["latest"]["foreign_net"], -37000)
        self.assertEqual(fut["latest"]["foreign_chg_1d"], 3000)

    def test_parse_yahoo_chart_quote(self):
        payload = {
            "chart": {
                "result": [
                    {
                        "meta": {"previousClose": 9000.0},
                        "indicators": {"quote": [{"close": [8774.86, 9186.71, None]}]},
                    }
                ]
            }
        }
        parsed = mh.parse_yahoo_chart_quote(payload, "^SOX", "費城半導體")
        self.assertEqual(parsed["close"], 9186.71)
        self.assertEqual(parsed["change_pct"], 4.69)


class TestMarketHubAndExtrasApi(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_market_hub_overview_and_stock_extras_endpoints(self):
        fake_overview = {
            "as_of": "2026-11-27",
            "market": {"taiex": {"label": "加權", "close": 39308.08, "change_pct": 0.4}, "tpex": {"label": "櫃買", "close": 285.77, "change_pct": -1.4}, "badge": "震盪中性・建議風險 ≤ 1.5%", "suggested_risk_pct": 1.5, "tone": "neutral"},
            "lights": None,
            "levels": {"close": 39308.08, "levels": []},
            "spot_5d": {"days": [], "sum_5d": None},
            "futures_5d": {"days": [], "latest": None},
            "margin_5d": {"days": [], "latest": None},
            "calendar_30d": {"revenue_deadline": None, "events": [], "ex_dividends": []},
            "news": [],
            "us_pulse": [],
            "sectors": {"top": [], "bottom": []},
        }
        fake_extras = {
            "symbol": "5521",
            "name": "工信",
            "as_of": "2026-11-27",
            "inst_5d": {"days": [{"date": "2026-11-27", "foreign_lots": 120.5, "trust_lots": 0.0, "dealer_lots": 15.0, "total_lots": 135.5}], "sum_5d": {"foreign_lots": 120.5, "trust_lots": 0.0, "dealer_lots": 15.0, "total_lots": 135.5}},
            "chip_deep": None,
            "levels_table": [{"label": "年線 (EMA200)", "price": 11.92, "kind": "ma", "relation": "above", "gap_pct": 6.91}],
            "fundamentals": {"per": 18.2, "pbr": 1.4, "dividend_yield": 3.5, "rev_month": "2026-10", "rev_yi": 6.5, "rev_yoy": 15.2, "flags": []},
            "calendar_30d": {"ex_dividends": [], "revenue_deadlines": [], "events": []},
            "news": {"buzz_score": 48, "buzz_level": "中等", "sentiment_label": "偏多", "ptt_posts": [], "news_articles": [], "finance_articles": []},
        }
        with (
            patch("app.api.market_hub.get_market_hub_overview", new=AsyncMock(return_value=fake_overview)),
            patch("app.api.ignition_desk.get_stock_extras", new=AsyncMock(return_value=fake_extras)),
        ):
            r1 = self.client.get("/api/v1/market-hub/overview")
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r1.json()["data"]["market"]["taiex"]["close"], 39308.08)

            r2 = self.client.get("/api/v1/ignition-desk/extras/5521")
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r2.json()["data"]["symbol"], "5521")
            self.assertEqual(r2.json()["data"]["inst_5d"]["sum_5d"]["total_lots"], 135.5)


if __name__ == "__main__":
    unittest.main()
