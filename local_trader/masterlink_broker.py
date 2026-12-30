"""第二期元富證券實盤轉接頭骨架（MasterLinkBroker — 預設雙重安全鎖禁止誤觸實盤）。

第二期接線步驟（待帳號開通 API 權限並安裝 MasterTradePy 後啟用）：
1. 安裝元富官方 Python API 套件 `MasterTradePy`（僅支援 Windows 環境）。
2. 設定元富憑證密碼與電子交易帳號於本機機密 `.env`（嚴禁進 Git）。
3. 實作 `MasterLinkBroker.get_quotes()`（接 `Quote` / `SOL` 行情回呼）與 `place_order()`
   （呼叫 `MasterTradePy` `Order` 下單物件，帶 `buy_sell` / `stock_no` / `price` / `qty`）。
4. 需同時將 `confirm_live_trading=True` 並通過二次授權檢查，才允許實盤送單。
"""

from __future__ import annotations

from typing import Any

from .broker_base import BrokerAdapter, FillReport, OrderRequest, Quote


class MasterLinkBroker(BrokerAdapter):
    """元富 MasterTradePy 實盤接點骨架（第一期鎖死禁止實盤）。"""

    mode = "LIVE"
    broker_name = "MasterLinkBroker"

    def __init__(self, *, account_id: str = "", confirm_live_trading: bool = False) -> None:
        self.account_id = account_id
        self.confirm_live_trading = bool(confirm_live_trading)

    def _guard_live(self) -> None:
        if not self.confirm_live_trading:
            raise NotImplementedError(
                "MasterLinkBroker 第二期實盤尚未解鎖：confirm_live_trading=False（安全保險絲攔截）"
            )
        raise NotImplementedError(
            "MasterLinkBroker 尚未接入 MasterTradePy SDK（第一期僅開放 SimBroker 模擬執行）"
        )

    def get_quotes(
        self,
        symbols: list[str],
        *,
        simulate: bool = False,
        armed_orders: list[dict[str, Any]] | None = None,
        open_positions: list[dict[str, Any]] | None = None,
    ) -> dict[str, Quote]:
        self._guard_live()
        return {}

    def place_order(self, order: OrderRequest) -> FillReport:
        self._guard_live()
        raise NotImplementedError
