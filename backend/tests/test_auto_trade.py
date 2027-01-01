"""元富方案 1（SIMULATION 模擬版）AI 條件單核准中心與本機執行器 API 單元測試。"""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import jwt
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.main import app
from app.trade import auto_trade as at


def _make_admin_token(is_admin: bool = True, email: str = "frank210@gmail.com") -> str:
    s = get_settings()
    return jwt.encode(
        {
            "email": email,
            "name": "Frank" if is_admin else "Guest",
            "is_admin": is_admin,
            "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        },
        s.admin_secret,
        algorithm="HS256",
    )


class TestAutoTradePureMath(unittest.TestCase):
    def test_fee_and_tax_calculation(self):
        # 最低手續費 20 元
        self.assertEqual(at.calc_commission_fee(10_000), 20)
        # 100,000 * 0.001425 = 142.5 -> 142 或 143（round(142.5) == 142）
        self.assertEqual(at.calc_commission_fee(100_000), round(100_000 * 0.001425))
        # ETF 0.1%, 個股 0.3%
        self.assertEqual(at.calc_securities_tax("0050", 100_000), 100)
        self.assertEqual(at.calc_securities_tax("3041", 100_000), 300)


class TestAutoTradeApiAndStateMachine(unittest.TestCase):
    def setUp(self):
        self.fake_db = at.reset_memory_store()
        # 插入本地 md_price 模擬日線（0050 / 3041 / 2498）
        for i in range(25):
            day = f"2026-12-{i + 1:02d}"
            self.fake_db.md_price.docs.extend([
                {"symbol": "0050", "date": day, "open": 190 + i * 0.2, "high": 192 + i * 0.2, "low": 189 + i * 0.2, "close": 191 + i * 0.2, "volume": 12_000_000},
                {"symbol": "3041", "date": day, "open": 30 - i * 0.1, "high": 31 - i * 0.1, "low": 29.5 - i * 0.1, "close": 30 - i * 0.1, "volume": 4_000_000},
                {"symbol": "2498", "date": day, "open": 45 + i * 0.1, "high": 46.5 + i * 0.1, "low": 44.2 + i * 0.1, "close": 45.5 + i * 0.1, "volume": 6_000_000},
            ])
        self.exec_token = "test-executor-secret-token-xyz"
        self.settings = get_settings()
        self._orig_exec_token = self.settings.auto_trade_executor_token
        self.settings.auto_trade_executor_token = self.exec_token

        self.patcher = patch("app.trade.auto_trade._resolve_db", return_value=self.fake_db)
        self.patcher.start()
        self.client = TestClient(app)
        self.admin_headers = {"X-Admin-Token": _make_admin_token(True)}
        self.guest_headers = {"X-Admin-Token": _make_admin_token(False, "guest@example.com")}
        self.exec_headers = {"X-Executor-Token": self.exec_token}

    def tearDown(self):
        self.patcher.stop()
        self.settings.auto_trade_executor_token = self._orig_exec_token

    def test_auth_isolation_and_role_boundaries(self):
        # 未授權一律 401
        self.assertEqual(self.client.get("/api/v1/auto-trade/overview").status_code, 401)
        self.assertEqual(self.client.post("/api/v1/auto-trade/proposals/generate").status_code, 401)
        self.assertEqual(self.client.get("/api/v1/auto-trade/executor/armed").status_code, 401)
        self.assertEqual(
            self.client.post("/api/v1/auto-trade/executor/heartbeat", json={"host": "pc"}).status_code,
            401,
        )

        # 非管理員 JWT -> 403
        self.assertEqual(self.client.get("/api/v1/auto-trade/overview", headers=self.guest_headers).status_code, 403)

        # 執行器 Token 絕不可呼叫管理員 API（審核/修改設定/煞車）
        self.assertEqual(
            self.client.get("/api/v1/auto-trade/overview", headers=self.exec_headers).status_code,
            401,
        )
        self.assertEqual(
            self.client.put(
                "/api/v1/auto-trade/config",
                headers=self.exec_headers,
                json={"whitelist": ["2330"]},
            ).status_code,
            401,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/auto-trade/orders/AT-1/approve",
                headers=self.exec_headers,
            ).status_code,
            401,
        )

        # 管理員 Token 不可冒充執行器 Token
        self.assertEqual(
            self.client.get("/api/v1/auto-trade/executor/armed", headers=self.admin_headers).status_code,
            401,
        )

    def test_hard_risk_controls_block_invalid_orders(self):
        # 1) 非白名單 2330 -> 400
        r1 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "2330",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 1000,
                "quantity": 50,
                "stop_loss_price": 950,
            },
        )
        self.assertEqual(r1.status_code, 400)
        self.assertIn("白名單", r1.json()["detail"])

        # 2) 單筆超額 (> 100,000) -> 400
        r2 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "0050",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 195,
                "quantity": 1000,  # 195,000 > 100,000
                "stop_loss_price": 188,
            },
        )
        self.assertEqual(r2.status_code, 400)
        self.assertIn("單筆上限", r2.json()["detail"])

        # 3) 缺少停損價 -> 400
        r3 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "3041",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 28,
                "quantity": 1000,
            },
        )
        self.assertEqual(r3.status_code, 400)
        self.assertIn("停損", r3.json()["detail"])

        # 4) 停損價 >= 觸發買價 -> 400
        r4 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "3041",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 28,
                "quantity": 1000,
                "stop_loss_price": 28,
            },
        )
        self.assertEqual(r4.status_code, 400)
        self.assertIn("嚴格低於", r4.json()["detail"])

        # 5) 嘗試切換成實盤模式 -> 400
        r5 = self.client.put(
            "/api/v1/auto-trade/config",
            headers=self.admin_headers,
            json={"mode": "LIVE"},
        )
        self.assertEqual(r5.status_code, 400)

    def test_proposal_generation_and_full_lifecycle(self):
        # 產生 AI 盤前提案（0050 / 3041 / 2498）
        gen = self.client.post("/api/v1/auto-trade/proposals/generate", headers=self.admin_headers)
        self.assertEqual(gen.status_code, 200)
        created = gen.json()["data"]["created"]
        self.assertEqual(len(created), 3)
        symbols = {o["symbol"]: o for o in created}
        self.assertEqual(set(symbols.keys()), {"0050", "3041", "2498"})

        for o in created:
            self.assertEqual(o["status"], "PENDING")
            self.assertEqual(o["mode"], "SIMULATION")
            self.assertLessEqual(o["estimated_amount"], 100_000)
            self.assertLess(o["stop_loss_price"], o["trigger_price"])

        # 重複點擊不應重複建立
        gen2 = self.client.post("/api/v1/auto-trade/proposals/generate", headers=self.admin_headers)
        self.assertEqual(len(gen2.json()["data"]["created"]), 0)
        self.assertEqual(set(gen2.json()["data"]["skipped_symbols"]), {"0050", "3041", "2498"})

        # 審核通過 0050，嘗試改成超額應被 400 攔下
        o_0050 = symbols["0050"]
        bad_approve = self.client.post(
            f"/api/v1/auto-trade/orders/{o_0050['order_id']}/approve",
            headers=self.admin_headers,
            json={"quantity": 2000},
        )
        self.assertEqual(bad_approve.status_code, 400)

        # 正常核准 0050 -> ARMED
        ok_approve = self.client.post(
            f"/api/v1/auto-trade/orders/{o_0050['order_id']}/approve",
            headers=self.admin_headers,
            json={"quantity": 400, "trigger_price": 195.0, "stop_loss_price": 189.0, "take_profit_price": 205.0},
        )
        self.assertEqual(ok_approve.status_code, 200)
        self.assertEqual(ok_approve.json()["data"]["status"], "ARMED")

        # 執行器送心跳與拉取 ARMED 單
        hb = self.client.post(
            "/api/v1/auto-trade/executor/heartbeat",
            headers=self.exec_headers,
            json={"host": "FRANK-PC", "broker_name": "SimBroker"},
        )
        self.assertEqual(hb.status_code, 200)
        self.assertTrue(hb.json()["data"]["executor_heartbeat"]["online"])

        armed_res = self.client.get("/api/v1/auto-trade/executor/armed", headers=self.exec_headers)
        self.assertEqual(armed_res.status_code, 200)
        self.assertFalse(armed_res.json()["data"]["paused"])
        self.assertEqual(len(armed_res.json()["data"]["orders"]), 1)

        # 模擬成交 ARMED -> FILLED（買進 400 股 @ 195.0 = 78,000，手續費 111）
        fill_res = self.client.post(
            "/api/v1/auto-trade/executor/report-fill",
            headers=self.exec_headers,
            json={"order_id": o_0050["order_id"], "event": "FILL", "price": 195.0},
        )
        self.assertEqual(fill_res.status_code, 200)
        filled_order = fill_res.json()["data"]
        self.assertEqual(filled_order["status"], "FILLED")
        buy_fee = at.calc_commission_fee(78_000)
        self.assertEqual(filled_order["fee"], buy_fee)

        # 模擬停利平倉 FILLED -> CLOSED（賣出 400 股 @ 205.0 = 82,000，ETF 證交稅 0.1% = 82）
        close_res = self.client.post(
            "/api/v1/auto-trade/executor/report-fill",
            headers=self.exec_headers,
            json={"order_id": o_0050["order_id"], "event": "CLOSE", "price": 205.0, "reason": "TAKE_PROFIT"},
        )
        self.assertEqual(close_res.status_code, 200)
        closed = close_res.json()["data"]
        self.assertEqual(closed["status"], "CLOSED")
        sell_fee = at.calc_commission_fee(82_000)
        sell_tax = at.calc_securities_tax("0050", 82_000)
        expected_pnl = round((205.0 - 195.0) * 400 - (buy_fee + sell_fee) - sell_tax, 2)
        self.assertEqual(closed["pnl"], expected_pnl)
        self.assertEqual(closed["tax"], sell_tax)

        # 駁回 3041、核准後撤單 2498
        o_3041 = symbols["3041"]
        o_2498 = symbols["2498"]
        rej = self.client.post(f"/api/v1/auto-trade/orders/{o_3041['order_id']}/reject", headers=self.admin_headers)
        self.assertEqual(rej.status_code, 200)
        self.assertEqual(rej.json()["data"]["status"], "REJECTED")

        app_2498 = self.client.post(f"/api/v1/auto-trade/orders/{o_2498['order_id']}/approve", headers=self.admin_headers)
        self.assertEqual(app_2498.status_code, 200)
        can_2498 = self.client.post(f"/api/v1/auto-trade/orders/{o_2498['order_id']}/cancel", headers=self.admin_headers)
        self.assertEqual(can_2498.status_code, 200)
        self.assertEqual(can_2498.json()["data"]["status"], "CANCELLED")

        # 總覽與稽核軌跡
        ov = self.client.get("/api/v1/auto-trade/overview", headers=self.admin_headers)
        self.assertEqual(ov.status_code, 200)
        ov_data = ov.json()["data"]
        self.assertEqual(ov_data["summary"]["realized_pnl"], expected_pnl)
        self.assertEqual(ov_data["summary"]["today_used_amount"], 78_000.0)
        self.assertGreaterEqual(len(ov_data["audit"]), 6)

    def test_kill_switch_and_daily_cap(self):
        # 降低單日上限為 60,000（單筆上限 50,000）來測試單日超額攔截
        cfg_res = self.client.put(
            "/api/v1/auto-trade/config",
            headers=self.admin_headers,
            json={"max_order_amount": 50_000, "max_daily_amount": 60_000},
        )
        self.assertEqual(cfg_res.status_code, 200)

        o1 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={"symbol": "3041", "condition_op": "<=", "trigger_price": 25, "quantity": 1600, "stop_loss_price": 22},
        ).json()["data"]
        o2 = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={"symbol": "2498", "condition_op": "<=", "trigger_price": 40, "quantity": 1000, "stop_loss_price": 36},
        ).json()["data"]

        self.assertEqual(self.client.post(f"/api/v1/auto-trade/orders/{o1['order_id']}/approve", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.post(f"/api/v1/auto-trade/orders/{o2['order_id']}/approve", headers=self.admin_headers).status_code, 200)

        # 啟動 Kill Switch -> executor/armed 必回空清單且 paused=true，且 report-fill 被 409 攔下
        ks_on = self.client.post("/api/v1/auto-trade/kill-switch", headers=self.admin_headers, json={"paused": True, "reason": "盤勢劇烈波動"})
        self.assertEqual(ks_on.status_code, 200)
        armed_paused = self.client.get("/api/v1/auto-trade/executor/armed", headers=self.exec_headers).json()["data"]
        self.assertTrue(armed_paused["paused"])
        self.assertEqual(armed_paused["orders"], [])
        self.assertEqual(
            self.client.post(
                "/api/v1/auto-trade/executor/report-fill",
                headers=self.exec_headers,
                json={"order_id": o1["order_id"], "event": "FILL", "price": 25.0},
            ).status_code,
            409,
        )

        # 解除 Kill Switch -> 第一筆 40,000 成功，第二筆再加 40,000 超過單日 60,000 被 400 拒絕
        self.client.post("/api/v1/auto-trade/kill-switch", headers=self.admin_headers, json={"paused": False})
        self.assertEqual(
            self.client.post(
                "/api/v1/auto-trade/executor/report-fill",
                headers=self.exec_headers,
                json={"order_id": o1["order_id"], "event": "FILL", "price": 25.0},
            ).status_code,
            200,
        )
        over_daily = self.client.post(
            "/api/v1/auto-trade/executor/report-fill",
            headers=self.exec_headers,
            json={"order_id": o2["order_id"], "event": "FILL", "price": 40.0},
        )
        self.assertEqual(over_daily.status_code, 400)
        self.assertIn("單日上限", over_daily.json()["detail"])

    def test_live_quotes_push_and_overview(self):
        # 未帶 X-Executor-Token 一律 401
        sample_payload = {
            "quotes": [
                {
                    "symbol": "2498",
                    "name": "宏達電",
                    "date": "2026-12-31",
                    "reference_price": 46.5,
                    "last_price": 47.2,
                    "close_price": 47.2,
                    "change": 0.7,
                    "change_percent": 1.51,
                    "total_volume": 8420,
                    "bid_price": 47.15,
                    "ask_price": 47.2,
                    "quote_time": "13:30:00",
                    "source": "TAISHIN_NOVA_READONLY",
                },
                {
                    "symbol": "0050",
                    "name": "元大台灣50",
                    "date": "2026-12-31",
                    "reference_price": 90.8,
                    "last_price": 91.5,
                    "close_price": 91.5,
                    "change": 0.7,
                    "change_percent": 0.77,
                    "total_volume": 21500,
                    "bid_price": 91.45,
                    "ask_price": 91.5,
                    "quote_time": "13:30:00",
                    "source": "TAISHIN_NOVA_READONLY",
                },
                {
                    "symbol": "3041",
                    "name": "揚智",
                    "date": "2026-12-31",
                    "reference_price": 28.4,
                    "last_price": 28.1,
                    "close_price": 28.1,
                    "change": -0.3,
                    "change_percent": -1.06,
                    "total_volume": 3120,
                    "bid_price": 28.05,
                    "ask_price": 28.1,
                    "quote_time": "13:30:00",
                    "source": "TAISHIN_NOVA_READONLY",
                },
            ],
            "runner_mode": "SIMULATION",
            "market_open": False,
            "pushed_at": "2026-12-31T13:35:00+08:00",
            "host": "FRANK-HOME-PC",
        }
        self.assertEqual(self.client.post("/api/v1/auto-trade/quotes/push", json=sample_payload).status_code, 401)
        self.assertEqual(
            self.client.post("/api/v1/auto-trade/quotes/push", headers=self.admin_headers, json=sample_payload).status_code,
            401,
        )

        # 拒絕 LIVE 模式推播 -> 400
        bad_mode = {**sample_payload, "runner_mode": "LIVE"}
        self.assertEqual(
            self.client.post("/api/v1/auto-trade/quotes/push", headers=self.exec_headers, json=bad_mode).status_code,
            400,
        )

        # 正確 Token 推播成功 -> 200
        push_res = self.client.post(
            "/api/v1/auto-trade/quotes/push",
            headers=self.exec_headers,
            json=sample_payload,
        )
        self.assertEqual(push_res.status_code, 200)
        push_data = push_res.json()["data"]
        self.assertTrue(push_data["ok"])
        self.assertEqual(push_data["count"], 3)
        self.assertTrue(push_data["runner_status"]["is_online"])
        self.assertEqual(push_data["runner_status"]["quote_source"], "TAISHIN_NOVA_READONLY")

        # overview 未登入維持 401
        self.assertEqual(self.client.get("/api/v1/auto-trade/overview").status_code, 401)

        # overview 登入後完整帶回 live_quotes（依白名單順序 0050 / 3041 / 2498）與 runner_status
        ov = self.client.get("/api/v1/auto-trade/overview", headers=self.admin_headers)
        self.assertEqual(ov.status_code, 200)
        ov_data = ov.json()["data"]
        self.assertEqual([q["symbol"] for q in ov_data["live_quotes"]], ["0050", "3041", "2498"])
        self.assertEqual(ov_data["live_quotes"][0]["last_price"], 91.5)
        self.assertEqual(ov_data["live_quotes"][1]["change"], -0.3)
        self.assertTrue(ov_data["runner_status"]["is_online"])
        self.assertEqual(ov_data["runner_status"]["symbols_count"], 3)
        self.assertEqual(ov_data["runner_status"]["host"], "FRANK-HOME-PC")

        # 超過 90 秒判定離線（is_online=False）
        stale_ts = (at.taipei_now() - timedelta(seconds=120)).isoformat(timespec="seconds")
        stale_status = at._build_runner_status({"last_quote_push_at": stale_ts, "symbols_count": 3})
        self.assertFalse(stale_status["is_online"])
        self.assertGreaterEqual(stale_status["seconds_ago"], 115)

    def test_generate_proposals_prefers_taishin_live_quotes_and_rescales_atr(self):
        # 推播與舊 md_price 價差超過 15% 的台新真實現價（重現 0050 / 3041 / 2498 除權息或大幅回檔情境）
        live_prices = {"0050": 91.5, "3041": 17.75, "2498": 32.65}
        push_res = self.client.post(
            "/api/v1/auto-trade/quotes/push",
            headers=self.exec_headers,
            json={
                "quotes": [
                    {"symbol": "0050", "name": "元大台灣50", "last_price": 91.5, "close_price": 91.5, "reference_price": 90.8},
                    {"symbol": "3041", "name": "揚智", "last_price": 17.75, "close_price": 17.75, "reference_price": 18.0},
                    {"symbol": "2498", "name": "宏達電", "last_price": 32.65, "close_price": 32.65, "reference_price": 32.4},
                ],
                "runner_mode": "SIMULATION",
                "market_open": False,
                "host": "FRANK-HOME-PC",
            },
        )
        self.assertEqual(push_res.status_code, 200)

        gen = self.client.post("/api/v1/auto-trade/proposals/generate", headers=self.admin_headers)
        self.assertEqual(gen.status_code, 200)
        created = gen.json()["data"]["created"]
        self.assertEqual(len(created), 3)

        for order in created:
            sym = order["symbol"]
            lp = live_prices[sym]
            self.assertEqual(order["price_source"], "TAISHIN_LIVE")
            self.assertAlmostEqual(order["reference_price"], lp, places=2)
            # 說明必標註台新 Nova 最新現價，不出現舊假基準價
            self.assertIn(f"依台新 Nova 最新現價 {lp:.2f} 計算", order["reasoning"])
            for stale_txt in ("195.50", "28.40", "46.80"):
                self.assertNotIn(stale_txt, order["reasoning"])
            # ATR14 應按現價 2%~3% 區間重估（絕不直接套用舊價 ATR）
            self.assertGreaterEqual(order["atr_14"], round(lp * 0.018, 2))
            self.assertLessEqual(order["atr_14"], round(lp * 0.035, 2))
            # 核心價位防呆不變式
            self.assertLess(order["stop_loss_price"], order["trigger_price"])
            self.assertLess(order["stop_loss_price"], lp)
            self.assertGreater(order["take_profit_price"], order["trigger_price"])
            if order["condition_op"] == "<=":
                self.assertLess(order["trigger_price"], lp)
            else:
                self.assertGreater(order["trigger_price"], lp)
                self.assertLessEqual(order["trigger_price"], round(lp * 1.15, 2))

        # 額外驗證：突破買進 (>=) 即使 ATR 偏小，停損價也必嚴格低於現價
        breakout_prop = at.compute_proposal_from_stats(
            "3041",
            "揚智",
            {"close": 17.75, "live_price": 17.75, "ma20": 18.20, "atr_14": 0.12, "price_source": "TAISHIN_LIVE"},
            {"max_order_amount": 100_000},
        )
        self.assertEqual(breakout_prop["condition_op"], ">=")
        self.assertGreater(breakout_prop["trigger_price"], 17.75)
        self.assertLess(breakout_prop["stop_loss_price"], 17.75)
        self.assertGreater(breakout_prop["take_profit_price"], breakout_prop["trigger_price"])

    def test_price_sanity_guard_blocks_bad_approve_and_manual(self):
        # 推播台新現價：3041=17.75、2498=32.65
        push_res = self.client.post(
            "/api/v1/auto-trade/quotes/push",
            headers=self.exec_headers,
            json={
                "quotes": [
                    {"symbol": "3041", "name": "揚智", "last_price": 17.75, "close_price": 17.75},
                    {"symbol": "2498", "name": "宏達電", "last_price": 32.65, "close_price": 32.65},
                ],
                "runner_mode": "SIMULATION",
            },
        )
        self.assertEqual(push_res.status_code, 200)

        # 1) 手動單停損價 >= 現價（3041 停損 26.62 > 現價 17.75）-> 400
        r_sl = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "3041",
                "condition_op": ">=",
                "trigger_price": 28.0,
                "quantity": 1000,
                "stop_loss_price": 26.62,
                "take_profit_price": 31.0,
            },
        )
        self.assertEqual(r_sl.status_code, 400)
        self.assertIn("風控攔截：停損價", r_sl.json()["detail"])

        # 2) 手動單低接 (<=) 觸發價 > 現價（2498 買價 46.22 > 現價 32.65）-> 400
        r_low = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "2498",
                "condition_op": "<=",
                "trigger_price": 46.22,
                "quantity": 1000,
                "stop_loss_price": 30.0,
                "take_profit_price": 50.0,
            },
        )
        self.assertEqual(r_low.status_code, 400)
        self.assertIn("低接買進（<=）觸發價", r_low.json()["detail"])

        # 3) 手動單突破 (>=) 觸發價超過現價 15%（2498 買價 40.0 > 32.65 * 1.15）-> 400
        r_brk = self.client.post(
            "/api/v1/auto-trade/orders/manual",
            headers=self.admin_headers,
            json={
                "symbol": "2498",
                "condition_op": ">=",
                "trigger_price": 40.0,
                "quantity": 1000,
                "stop_loss_price": 30.0,
                "take_profit_price": 45.0,
            },
        )
        self.assertEqual(r_brk.status_code, 400)
        self.assertIn("超過 15%", r_brk.json()["detail"])

        # 4) 舊過期 PENDING 提案在核准時必被攔截（停損 42.92 > 32.65 且 <= 46.22 > 32.65）
        stale_order_id = "AT-STALE-2498"
        self.fake_db.auto_trade_orders.docs.append(
            {
                "order_id": stale_order_id,
                "symbol": "2498",
                "name": "宏達電",
                "side": "BUY",
                "condition_op": "<=",
                "trigger_price": 46.22,
                "quantity": 2000,
                "estimated_amount": 92440.0,
                "stop_loss_price": 42.92,
                "take_profit_price": 51.17,
                "atr_14": 1.65,
                "valid_until": "2027-01-02 13:30",
                "reasoning": "舊提案",
                "mode": "SIMULATION",
                "status": "PENDING",
                "created_at": at.now_iso(),
                "updated_at": at.now_iso(),
            }
        )
        bad_app1 = self.client.post(
            f"/api/v1/auto-trade/orders/{stale_order_id}/approve",
            headers=self.admin_headers,
        )
        self.assertEqual(bad_app1.status_code, 400)
        self.assertIn("風控攔截：停損價", bad_app1.json()["detail"])

        # 只降停損但仍維持低接 <= 46.22 > 32.65 -> 仍被 400 攔下
        bad_app2 = self.client.post(
            f"/api/v1/auto-trade/orders/{stale_order_id}/approve",
            headers=self.admin_headers,
            json={"stop_loss_price": 30.0},
        )
        self.assertEqual(bad_app2.status_code, 400)
        self.assertIn("低接買進（<=）觸發價", bad_app2.json()["detail"])

        # 修正觸發價與停損價至合理區間後，核准成功 -> 200 ARMED
        ok_app = self.client.post(
            f"/api/v1/auto-trade/orders/{stale_order_id}/approve",
            headers=self.admin_headers,
            json={"trigger_price": 32.2, "stop_loss_price": 30.5, "take_profit_price": 35.2, "quantity": 2000},
        )
        self.assertEqual(ok_app.status_code, 200)
        self.assertEqual(ok_app.json()["data"]["status"], "ARMED")


if __name__ == "__main__":
    unittest.main()
