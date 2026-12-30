# FinLab 本機 Windows PC 自動條件單執行器（元富方案 1）

第一期使用 `SimBroker` 模擬執行（抓取 TWSE/TPEx MIS 與 CNYES 免費即時價、照台股 0.1425% 手續費與 0.1%/0.3% 證交稅計算損益），**不動真錢**。

## 1. 本機設定檔（不進 Git）

於倉庫外路徑建立 `C:\Users\frank\.gemini\antigravity\scratch\local-trader-config\.env`：

```ini
FINLAB_BASE_URL=https://finlab.43-133-44-216.sslip.io
AUTO_TRADE_EXECUTOR_TOKEN=<雲端同一把執行器專用 Token>
LOCAL_TRADER_BROKER=sim
```

## 2. 執行指令

- 休市演練單輪（模擬觸發成交並回報雲端帳本）：
  ```powershell
  python local_trader/runner.py --simulate --once
  ```
- 盤中背景常駐監看（每 5 秒送心跳並盯盤）：
  ```powershell
  python local_trader/runner.py --interval 5
  ```

## 3. 第二期熱插拔元富證券實盤（MasterTradePy）

1. 本機安裝元富官方 `MasterTradePy` 套件與帳號憑證。
2. 於 `local_trader/masterlink_broker.py` 實作 `get_quotes()` 與 `place_order()`，並解除 `confirm_live_trading` 雙重安全保險絲。
3. 啟動時改用 `--broker masterlink`，主迴圈 `runner.py` 與雲端核准中心不需重寫。
