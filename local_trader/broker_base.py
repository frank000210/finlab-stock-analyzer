"""下單執行器抽象介面（第一期 SimBroker ↔ 第二期元富 MasterLinkBroker 熱插拔邊界）。"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Optional


@dataclass(frozen=True)
class Quote:
    symbol: str
    price: float
    source: str
    quote_time: str = ""


@dataclass(frozen=True)
class OrderRequest:
    order_id: str
    symbol: str
    side: str  # "BUY" | "SELL"
    quantity: int
    price: float
    reason: str = ""
    stop_loss_price: Optional[float] = None
    take_profit_price: Optional[float] = None
    trigger_price: Optional[float] = None
    condition_op: str = ""


@dataclass(frozen=True)
class FillReport:
    order_id: str
    symbol: str
    side: str
    filled_price: float
    quantity: int
    fee: int
    tax: int
    broker_name: str
    mode: str
    reason: str = ""


class BrokerAdapter(ABC):
    """券商介面抽象層：主迴圈只依賴此介面，第二期可直接替換實盤實作。"""

    mode: str = "SIMULATION"
    broker_name: str = "BaseBroker"

    @abstractmethod
    def get_quotes(
        self,
        symbols: list[str],
        *,
        simulate: bool = False,
        armed_orders: list[dict[str, Any]] | None = None,
        open_positions: list[dict[str, Any]] | None = None,
    ) -> dict[str, Quote]:
        """取得最新報價（symbol -> Quote）。"""

    @abstractmethod
    def place_order(self, order: OrderRequest) -> FillReport:
        """送出委託並回傳成交回報。"""
