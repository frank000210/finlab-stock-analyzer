"""FinLab 16:9 即時互動 AI 戰情室 HUD 與當沖轉折預警後端測試。"""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.analysis import hud_realtime as hud
from app.main import app


class _FakeCursor:
    def __init__(self, docs: list[dict]):
        self._docs = list(docs)

    def sort(self, key: str, direction: int = -1):
        self._docs.sort(key=lambda d: d.get(key, ""), reverse=(direction < 0))
        return self

    def limit(self, n: int):
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length: int = 100):
        return self._docs[:length]


class _FakeCollection:
    def __init__(self, docs: list[dict] | None = None):
        self.docs: list[dict] = list(docs or [])

    async def insert_one(self, doc: dict):
        self.docs.append(dict(doc))

    def find(self, query: dict | None = None, projection: dict | None = None):
        query = query or {}
        matched = []
        for d in self.docs:
            ok = True
            for k, v in query.items():
                if isinstance(v, dict) and "$in" in v:
                    if d.get(k) not in v["$in"]:
                        ok = False
                        break
                elif d.get(k) != v:
                    ok = False
                    break
            if ok:
                row = dict(d)
                if projection and projection.get("_id") == 0:
                    row.pop("_id", None)
                matched.append(row)
        return _FakeCursor(matched)

    async def find_one(self, query: dict):
        for d in self.docs:
            if all(d.get(k) == v for k, v in query.items()):
                return dict(d)
        return None

    async def delete_one(self, query: dict):
        before = len(self.docs)
        self.docs = [d for d in self.docs if not all(d.get(k) == v for k, v in query.items())]
        deleted = before - len(self.docs)
        return type("DeleteRes", (), {"deleted_count": deleted})()

    async def distinct(self, field: str):
        return list({d.get(field) for d in self.docs if d.get(field) is not None})


class _FakeDb:
    def __init__(self):
        self.hud_turning_points = _FakeCollection()
        self.watchlist = _FakeCollection([{"symbol": "2330"}, {"symbol": "2454"}])
        self.settings = _FakeCollection()
        self.cache = _FakeCollection()
        self.md_price = _FakeCollection([
            {"symbol": "2330", "date": "2026-12-24", "open": 1050, "high": 1068, "low": 1045, "close": 1060, "volume": 32_000_000},
            {"symbol": "2330", "date": "2026-12-25", "open": 1060, "high": 1072, "low": 1055, "close": 1065, "volume": 35_000_000},
            {"symbol": "2454", "date": "2026-12-25", "open": 1370, "high": 1395, "low": 1365, "close": 1390, "volume": 8_200_000},
        ])

    def __getitem__(self, name: str):
        return getattr(self, name)


class TestHudParsersAndFeatures(unittest.TestCase):
    def setUp(self):
        hud.clear_hud_runtime_state()

    def test_parse_mis_msg_array_with_bid_fallback_and_orderbook(self):
        payload = [
            {
                "c": "2330",
                "n": "台積電",
                "y": "1050.00",
                "o": "1055.00",
                "h": "1070.00",
                "l": "1050.00",
                "z": "-",  # 盤中試撮/無最新成交價時回退買一
                "b": "1065.00_1060.00_",
                "a": "1070.00_1075.00_",
                "g": "300_200_150_100_50",  # sum = 800
                "f": "100_50_25_15_10",    # sum = 200
                "tv": "45",
                "v": "18500",
                "t": "10:15:00",
            },
            {
                # 重複的較小量或空檔不應蓋過有量資料
                "c": "2330",
                "n": "台積電",
                "y": "1050.00",
                "z": "1065.00",
                "v": "0",
            },
        ]
        parsed = hud.parse_mis_msg_array(payload)
        self.assertIn("2330", parsed)
        q = parsed["2330"]
        self.assertEqual(q["price"], 1065.0)
        self.assertEqual(q["volume_lots"], 18500)
        self.assertEqual(q["tv"], 45)
        self.assertAlmostEqual(q["orderbook_imbalance"], 0.6, places=2)
        self.assertEqual(q["source"], "LIVE_MIS")

    def test_parse_cnyes_tw_quotes(self):
        payload = {
            "statusCode": 200,
            "data": [
                {"0": "TWS:2454:STOCK", "200009": "聯發科", "6": 1410, "21": 1390, "19": 1395, "12": 1415, "13": 1390, "800001": 6400}
            ],
        }
        parsed = hud.parse_cnyes_tw_quotes(payload)
        self.assertIn("2454", parsed)
        self.assertEqual(parsed["2454"]["price"], 1410.0)
        self.assertEqual(parsed["2454"]["source"], "LIVE_CNYES")
        self.assertAlmostEqual(parsed["2454"]["change_pct"], 1.44, places=2)

    def test_ring_buffer_7d_features_and_atr_stop(self):
        db_stats = {"atr_14": 20.0, "ma20": 1000.0, "avg_vol_5d_lots": 20000.0}
        quotes = [
            {"price": 1000.0, "open": 1000.0, "high": 1005.0, "low": 995.0, "prev_close": 998.0, "volume_lots": 5000, "tv": 50, "orderbook_imbalance": 0.1, "quote_time": "09:10:00"},
            {"price": 1002.0, "open": 1000.0, "high": 1005.0, "low": 995.0, "prev_close": 998.0, "volume_lots": 5060, "tv": 60, "orderbook_imbalance": 0.2, "quote_time": "09:10:05"},
            {"price": 1004.0, "open": 1000.0, "high": 1005.0, "low": 995.0, "prev_close": 998.0, "volume_lots": 5120, "tv": 60, "orderbook_imbalance": 0.3, "quote_time": "09:10:10"},
            {"price": 1012.0, "open": 1000.0, "high": 1012.0, "low": 995.0, "prev_close": 998.0, "volume_lots": 5320, "tv": 200, "orderbook_imbalance": 0.45, "quote_time": "09:10:15"},
        ]
        res = None
        for idx, q in enumerate(quotes):
            res = hud.record_tick_and_compute_features("2330", q, db_stats, now_ts=1700000000.0 + idx * 5, elapsed_min=60.0, namespace="test")

        assert res is not None
        self.assertEqual(res["delta_vol"], 200)
        self.assertGreater(res["vol_surge_ratio"], 2.0)
        self.assertGreater(res["price_velocity_pct"], 0.9)
        self.assertGreater(res["vwap_dev_pct"], 0.5)
        self.assertAlmostEqual(res["stop_2atr_price"], 972.0, places=2)
        self.assertAlmostEqual(res["ma20_bias_pct"], 1.2, places=2)
        self.assertEqual(len(res["gates"]), 6)
        self.assertEqual(len(res["intraday_series"]), 4)

    def test_turning_similarity_up_vs_down_pre_alert(self):
        up_features = {
            "vol_surge_ratio": 2.3,
            "est_vol_ratio": 1.6,
            "vwap_dev_pct": 0.38,
            "price_velocity_pct": 0.45,
            "rebound_from_low_pct": 0.9,
            "pullback_from_high_pct": -1.0,
            "orderbook_imbalance": 0.42,
        }
        res_up = hud.compute_turning_similarity(up_features, [], [], threshold=75)
        self.assertGreaterEqual(res_up["up_turn_similarity"], 75)
        self.assertLess(res_up["down_turn_similarity"], 65)
        self.assertEqual(res_up["pre_alert"], "UP_PRE_ALERT")
        self.assertTrue(len(res_up["up_reasons"]) >= 2)

        down_features = {
            "vol_surge_ratio": 2.2,
            "est_vol_ratio": 1.5,
            "vwap_dev_pct": -0.40,
            "price_velocity_pct": -0.45,
            "rebound_from_low_pct": 1.1,
            "pullback_from_high_pct": -0.85,
            "orderbook_imbalance": -0.44,
        }
        res_dn = hud.compute_turning_similarity(down_features, [], [], threshold=75)
        self.assertGreaterEqual(res_dn["down_turn_similarity"], 75)
        self.assertLess(res_dn["up_turn_similarity"], 65)
        self.assertEqual(res_dn["pre_alert"], "DOWN_PRE_ALERT")

        # 門檻調高到 90% 時（一般波動不應誤觸發 pre_alert）
        moderate_up = {
            "vol_surge_ratio": 1.4,
            "est_vol_ratio": 1.1,
            "vwap_dev_pct": 0.12,
            "price_velocity_pct": 0.15,
            "rebound_from_low_pct": 0.35,
            "pullback_from_high_pct": -0.5,
            "orderbook_imbalance": 0.12,
        }
        res_strict = hud.compute_turning_similarity(moderate_up, [], [], threshold=90)
        self.assertIsNone(res_strict["pre_alert"])

    def test_market_open_hours_taipei(self):
        # 2026-12-25 是週五
        tz = timezone(timedelta(hours=8))
        self.assertTrue(hud.is_tw_market_open(datetime(2026, 12, 25, 9, 5, tzinfo=tz)))
        self.assertFalse(hud.is_tw_market_open(datetime(2026, 12, 25, 14, 0, tzinfo=tz)))
        # 2026-12-26 是週六
        self.assertFalse(hud.is_tw_market_open(datetime(2026, 12, 26, 10, 0, tzinfo=tz)))


class TestHudApiEndpoints(unittest.TestCase):
    def setUp(self):
        hud.clear_hud_runtime_state()
        self.fake_db = _FakeDb()
        self.client = TestClient(app)

    def test_realtime_simulate_and_turning_point_crud(self):
        with patch.object(hud, "_get_db_safe", new=AsyncMock(return_value=self.fake_db)):
            # 1. 模擬模式
            r_sim = self.client.get("/api/hud/realtime?symbols=2330,2454,3231&simulate=1&threshold=70")
            self.assertEqual(r_sim.status_code, 200)
            data = r_sim.json()["data"]
            self.assertEqual(data["market_status"], "SIMULATED")
            self.assertTrue(data["simulated"])
            self.assertEqual(len(data["stocks"]), 3)
            self.assertIn("up_turn_similarity", data["stocks"][0])
            self.assertIn("stop_2atr_price", data["stocks"][0])

            # 2. 新增轉折點特徵紀錄
            sample_features = data["stocks"][0]["features"]
            r_post = self.client.post(
                "/api/hud/turning-points",
                json={
                    "symbol": "2330",
                    "direction": "UP_TURN",
                    "price": data["stocks"][0]["price"],
                    "source": "manual",
                    "note": "測試買點標記",
                    "features": sample_features,
                },
            )
            self.assertEqual(r_post.status_code, 200)
            created = r_post.json()["data"]
            rec_id = created["id"]
            self.assertEqual(created["symbol"], "2330")
            self.assertEqual(created["direction"], "UP_TURN")

            # 3. 查詢紀錄與統計對照檔
            r_list = self.client.get("/api/hud/turning-points?symbol=2330&limit=10")
            self.assertEqual(r_list.status_code, 200)
            self.assertEqual(len(r_list.json()["data"]["items"]), 1)

            r_prof = self.client.get("/api/hud/turning-points/profile?symbol=2330")
            self.assertEqual(r_prof.status_code, 200)
            prof = r_prof.json()["data"]
            self.assertEqual(prof["up_count"], 1)
            self.assertEqual(len(prof["comparisons"]), 7)

            # 4. 刪除紀錄
            r_del = self.client.delete(f"/api/hud/turning-points/{rec_id}")
            self.assertEqual(r_del.status_code, 200)
            self.assertTrue(r_del.json()["data"]["deleted"])

            r_del_missing = self.client.delete(f"/api/hud/turning-points/{rec_id}")
            self.assertEqual(r_del_missing.status_code, 404)

    def test_realtime_live_mis_fallback_and_shared_cache(self):
        fake_cnyes = {
            "2330": {
                "symbol": "2330", "name": "台積電", "price": 1070.0, "prev_close": 1060.0,
                "open": 1062.0, "high": 1075.0, "low": 1060.0, "change": 10.0, "change_pct": 0.94,
                "tv": 30, "volume_lots": 12000, "bid_vol": 200, "ask_vol": 100,
                "orderbook_imbalance": 0.33, "quote_time": "10:30:00", "source": "LIVE_CNYES",
            }
        }
        mis_mock = AsyncMock(return_value={})
        cnyes_mock = AsyncMock(return_value=fake_cnyes)
        with (
            patch.object(hud, "_get_db_safe", new=AsyncMock(return_value=self.fake_db)),
            patch.object(hud, "is_tw_market_open", return_value=True),
            patch.object(hud, "_fetch_mis_batch", new=mis_mock),
            patch.object(hud, "_fetch_cnyes_tw_batch", new=cnyes_mock),
        ):
            r1 = self.client.get("/api/hud/realtime?symbols=2330")
            r2 = self.client.get("/api/hud/realtime?symbols=2330")
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r1.json()["data"]["market_status"], "LIVE_CNYES")
            # 5 秒共用快取：第二次呼叫不應再次請求上游
            self.assertEqual(mis_mock.await_count, 1)
            self.assertEqual(cnyes_mock.await_count, 1)


if __name__ == "__main__":
    unittest.main()
