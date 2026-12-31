"""台新證券 Nova API 100% 唯讀即時報價提供者（TaishinQuoteProvider）。

安全紅線：
1. 僅執行 `sdk.login(...)`、`sdk.get_market_time(...)`、`sdk.init_realtime(...)` 與
   `sdk.marketdata.rest_client.stock.intraday.quote(symbol=...)`。
2. 嚴禁任何真實委託／改價／改量／刪單 API（0 次下單呼叫、0 次匯入下單專有型別）。
3. 憑證僅自 Windows 認證管理員（`WinVaultKeyring` / DPAPI，服務名 `FinLab_Taishin_NovaAPI`）讀取，
   不讀明碼環境變數、不寫入磁碟、不列印敏感資訊。
"""

from __future__ import annotations

import logging
import math
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Optional

from .broker_base import Quote

logger = logging.getLogger("local_trader.taishin")

TAIPEI_TZ = timezone(timedelta(hours=8))
SERVICE_NAME = "FinLab_Taishin_NovaAPI"
CREDENTIAL_KEYS: tuple[str, ...] = ("personal_id", "password", "cert_path", "cert_pass")

INTRADAY_INTERVAL_SEC = 10
AFTER_HOURS_INTERVAL_SEC = 60


def is_tw_market_open(now_dt: Optional[datetime] = None) -> bool:
    """判斷目前台北時間是否位於台股盤中時段（週一～週五 09:00–13:35）。"""
    dt = (now_dt or datetime.now(TAIPEI_TZ)).astimezone(TAIPEI_TZ)
    if dt.weekday() >= 5:
        return False
    hhmm = dt.hour * 100 + dt.minute
    return 900 <= hhmm <= 1335


def _to_float(raw: Any) -> Optional[float]:
    if raw is None or isinstance(raw, bool):
        return None
    s = str(raw).strip().replace(",", "")
    if not s or s in ("-", "--", "N/A", "null", "None"):
        return None
    try:
        val = float(s)
        if math.isnan(val) or math.isinf(val):
            return None
        return round(val, 4)
    except (TypeError, ValueError):
        return None


def _to_int(raw: Any) -> Optional[int]:
    val = _to_float(raw)
    if val is None:
        return None
    return int(round(val))


def _first_book_price(levels: Any) -> Optional[float]:
    if not isinstance(levels, list) or not levels:
        return None
    first = levels[0]
    if isinstance(first, dict):
        return _to_float(first.get("price"))
    return _to_float(first)


def _format_quote_time(raw: dict[str, Any]) -> str:
    """將 Fugle/台新報價時間欄位（epoch us/ms 或字串）轉為 HH:MM:SS（台北時間）。"""
    last_trade = raw.get("lastTrade") if isinstance(raw.get("lastTrade"), dict) else {}
    for candidate in (last_trade.get("time"), raw.get("lastUpdated"), raw.get("time")):
        if candidate is None:
            continue
        if isinstance(candidate, (int, float)) and candidate > 0:
            ts = float(candidate)
            if ts > 1e14:
                ts /= 1_000_000.0
            elif ts > 1e11:
                ts /= 1_000.0
            try:
                return datetime.fromtimestamp(ts, tz=TAIPEI_TZ).strftime("%H:%M:%S")
            except Exception:
                continue
        text = str(candidate).strip()
        if text:
            if "T" in text:
                text = text.split("T", 1)[1]
            return text[:8]
    return datetime.now(TAIPEI_TZ).strftime("%H:%M:%S")


def load_taishin_credentials_from_win_vault() -> dict[str, str]:
    """強制自 Windows 認證管理員（WinVaultKeyring / DPAPI）讀取憑證，嚴禁使用明碼後端。"""
    if os.name != "nt":
        raise RuntimeError("台新 Nova API 唯讀連線僅支援 Windows 系統的 Windows 認證管理員（DPAPI）。")
    import keyring
    from keyring.backends.Windows import WinVaultKeyring

    kr = keyring.get_keyring()
    if not isinstance(kr, WinVaultKeyring):
        kr = WinVaultKeyring()
        keyring.set_keyring(kr)
    active = keyring.get_keyring()
    if not isinstance(active, WinVaultKeyring):
        raise RuntimeError(f"安全檢查失敗：keyring 後端為 {type(active).__name__}，非 WinVaultKeyring。")

    creds: dict[str, str] = {}
    for key in CREDENTIAL_KEYS:
        val = keyring.get_password(SERVICE_NAME, key)
        if val:
            creds[key] = val
    missing = [k for k in CREDENTIAL_KEYS if not creds.get(k)]
    if missing:
        raise RuntimeError(
            f"Windows 認證管理員（{SERVICE_NAME}）缺少憑證項目：{', '.join(missing)}。"
            "請先執行 C:\\MasterLinkAPI\\1_setup_credentials.bat。"
        )
    if not Path(creds["cert_path"]).is_file():
        raise RuntimeError("找不到設定的 .pfx 憑證檔案，請重新執行 setup_credentials.py 確認路徑。")
    return creds


def parse_taishin_quote(raw_quote: Any, symbol: str) -> Optional[dict[str, Any]]:
    """將台新 Nova API（fugle-marketdata）單檔報價 dict 正規化為雲端推播格式。"""
    if not isinstance(raw_quote, dict) or not raw_quote:
        return None
    sym = str(raw_quote.get("symbol") or symbol).strip().upper()
    if not sym:
        return None

    total = raw_quote.get("total") if isinstance(raw_quote.get("total"), dict) else {}
    ref_price = _to_float(raw_quote.get("referencePrice"))
    last_price = _to_float(raw_quote.get("lastPrice"))
    close_price = _to_float(raw_quote.get("closePrice"))
    bid_price = _first_book_price(raw_quote.get("bids"))
    ask_price = _first_book_price(raw_quote.get("asks"))

    effective_price = last_price or close_price or ref_price or bid_price or ask_price
    if effective_price is None or effective_price <= 0:
        return None

    change = _to_float(raw_quote.get("change"))
    change_pct = _to_float(raw_quote.get("changePercent"))
    if change is None and ref_price and effective_price:
        change = round(effective_price - ref_price, 4)
    if change_pct is None and change is not None and ref_price and ref_price > 0:
        change_pct = round((change / ref_price) * 100.0, 2)

    total_vol = _to_int(total.get("tradeVolume"))
    if total_vol is None:
        total_vol = _to_int(raw_quote.get("tradeVolume"))

    return {
        "symbol": sym,
        "name": str(raw_quote.get("name") or "").strip(),
        "date": str(raw_quote.get("date") or datetime.now(TAIPEI_TZ).strftime("%Y-%m-%d")).strip(),
        "reference_price": ref_price,
        "last_price": last_price if last_price is not None else effective_price,
        "close_price": close_price if close_price is not None else effective_price,
        "change": change,
        "change_percent": change_pct,
        "total_volume": total_vol,
        "bid_price": bid_price,
        "ask_price": ask_price,
        "quote_time": _format_quote_time(raw_quote),
        "source": "TAISHIN_NOVA_READONLY",
    }


def _default_sdk_factory() -> Any:
    from taishin_sdk import TaishinSDK

    return TaishinSDK()


class TaishinQuoteProvider:
    """台新證券 Nova API 100% 唯讀即時報價提供者（內建重連與節流）。"""

    source_name = "TAISHIN_NOVA_READONLY"

    def __init__(
        self,
        *,
        sdk_factory: Optional[Callable[[], Any]] = None,
        credentials_loader: Optional[Callable[[], dict[str, str]]] = None,
        intraday_interval_sec: int = INTRADAY_INTERVAL_SEC,
        after_hours_interval_sec: int = AFTER_HOURS_INTERVAL_SEC,
    ) -> None:
        self._sdk_factory = sdk_factory or _default_sdk_factory
        self._credentials_loader = credentials_loader or load_taishin_credentials_from_win_vault
        self.intraday_interval_sec = max(3, int(intraday_interval_sec))
        self.after_hours_interval_sec = max(10, int(after_hours_interval_sec))
        self._sdk: Any = None
        self._account: Any = None
        self._connected: bool = False

    def recommended_interval(self, now_dt: Optional[datetime] = None) -> int:
        return self.intraday_interval_sec if is_tw_market_open(now_dt) else self.after_hours_interval_sec

    def _connect(self, *, force: bool = False) -> bool:
        if self._connected and not force and self._sdk is not None:
            return True
        creds = self._credentials_loader()
        sdk = self._sdk_factory()
        accounts_raw = sdk.login(
            creds["personal_id"],
            creds["password"],
            creds["cert_path"],
            creds["cert_pass"],
        )
        accounts = list(accounts_raw) if accounts_raw is not None else []
        if not accounts:
            raise RuntimeError("台新 Nova API 登入成功但未回傳任何帳號。")
        primary_acc = accounts[0]

        today_ymd = datetime.now(TAIPEI_TZ).strftime("%Y-%m-%d")
        try:
            sdk.get_market_time(primary_acc, today_ymd)
        except Exception as exc:
            logger.debug("get_market_time 略過（非致命）：%s", exc)

        sdk.init_realtime(primary_acc)
        self._sdk = sdk
        self._account = primary_acc
        self._connected = True
        logger.info("台新 Nova API 100% 唯讀行情初始化完成（0 筆真實下單功能）")
        return True

    def _query_one(self, symbol: str) -> Any:
        rest_stock = self._sdk.marketdata.rest_client.stock
        return rest_stock.intraday.quote(symbol=symbol)

    def fetch_quotes(self, symbols: list[str]) -> tuple[list[dict[str, Any]], dict[str, Quote]]:
        """唯讀抓取指定標的清單之台新報價；單檔異常僅記錄警告不崩潰。"""
        clean_syms: list[str] = []
        for s in symbols:
            sym = str(s or "").strip().upper()
            if sym and sym not in clean_syms:
                clean_syms.append(sym)
        if not clean_syms:
            return [], {}

        try:
            self._connect()
        except Exception as exc:
            logger.warning("台新 Nova API 連線初始化失敗，將於下一輪重試：%s", exc)
            self._connected = False
            return [], {}

        rich_quotes: list[dict[str, Any]] = []
        broker_quotes: dict[str, Quote] = {}
        reconnected_once = False

        for sym in clean_syms:
            raw: Any = None
            try:
                raw = self._query_one(sym)
            except Exception as exc:
                logger.warning("抓取 %s 台新報價失敗（%s），嘗試重連一次", sym, exc)
                if not reconnected_once:
                    reconnected_once = True
                    try:
                        self._connect(force=True)
                        raw = self._query_one(sym)
                    except Exception as retry_exc:
                        logger.warning("重連後抓取 %s 仍失敗，跳過本輪：%s", sym, retry_exc)
                        self._connected = False
                        continue
                else:
                    continue

            parsed = parse_taishin_quote(raw, sym)
            if not parsed:
                logger.warning("台新 API 回傳 %s 空值或無效報價，略過本輪", sym)
                continue

            rich_quotes.append(parsed)
            eff_price = float(parsed["last_price"] or parsed["close_price"] or parsed["reference_price"])
            broker_quotes[sym] = Quote(
                symbol=sym,
                price=round(eff_price, 2),
                source=self.source_name,
                quote_time=str(parsed.get("quote_time") or ""),
            )

        return rich_quotes, broker_quotes
