# M5Stack AtomS3U 遠端喚醒器 — 5 分鐘到貨啟用指南

貨到插上就能用！手機控制頁已經先建置完成：
👉 **https://43-133-44-216.sslip.io/wake/**

---

## 一、AtomS3U（SKU: K125 / ESP32-S3FN8）官方腳位對照

本韌體完全依據 M5Stack 官方文件腳位實作（無須外接任何模組）：

| 元件 | ESP32-S3 GPIO | 用途 |
|---|---|---|
| **WS2812 RGB LED** | **GPIO 35** | 桌邊狀態燈／看板待審琥珀呼吸燈 |
| **實體按鈕（SW）** | **GPIO 41** | 短按切換燈色、長按 1.5 秒本機測試喚醒鍵 |
| **USB Type-A（OTG）** | **GPIO 19 (D−) / GPIO 20 (D+)** | 模擬 USB 鍵盤＋自訂 `HID_VARIABLE` 系統電源鍵＋`Remote Wakeup` 喚醒訊號 |
| **IR 紅外線發射** | **GPIO 12** | 預留（可擴充冷氣／螢幕紅外線遙控） |
| **PDM 麥克風** | **GPIO 38 (DATA) / GPIO 39 (CLK)** | 預留 |
| **Grove PORT.A** | **GPIO 2 (Yellow) / GPIO 1 (White)** | 預留擴充槽 |

---

## 二、5 分鐘燒錄與啟用步驟

### 步驟 1：安裝 Arduino IDE 與 ESP32 開發板套件
1. 開啟 **Arduino IDE 2.x**。
2. 到 **File → Preferences → Additional Boards Manager URLs** 加入：
   ```text
   https://espressif.github.io/arduino-esp32/package_esp32_index.json
   ```
3. 到 **Tools → Board → Boards Manager** 搜尋 `esp32`（建議安裝 **3.0.x 以上**，內建 `rgbLedWrite` 與完整 TinyUSB）。
4. **免裝額外第三方套件**：本程式僅使用內建 `WiFi`、`WiFiMulti`、`HTTPClient`、`USB`、`USBHID`、`USBHIDKeyboard` 與 `tusb.h`。

### 步驟 2：填寫個人設定檔 `secrets.h`
1. 到資料夾 `hardware/atoms3u-wake/atoms3u_wake/`。
2. 複製 `secrets.example.h` 並改名為 **`secrets.h`**（已被 `.gitignore` 忽略，不會誤推上 GitHub）。
3. 用記事本打開 `secrets.h` 修改以下欄位：
   - `WIFI_SSID` / `WIFI_PASSWORD`：主要 **2.4GHz Wi-Fi 名稱與密碼**（ESP32-S3 不支援 5GHz）
   - `WIFI_SSID_2` / `WIFI_PASSWORD_2`：備援 **2.4GHz Wi-Fi 名稱與密碼**（例如延伸器；韌體會透過 `WiFiMulti` 自動選訊號最強者連線，無備援可留 `""`）
   - `WAKE_API_TOKEN`：填入雲端存取密碼（與伺服器 `WAKE_API_TOKEN` 或 `AGENT_DASHBOARD_WRITE_TOKEN` 相同）

### 步驟 3：切換下載模式並燒錄
1. 在 Arduino IDE 頂部 **Tools** 選單確認以下設定：
   - **Board**：`M5AtomS3`（或 `ESP32S3 Dev Module`）
   - **USB Mode**：`USB-OTG (TinyUSB)`
   - **USB CDC On Boot**：`Disabled`（由韌體於 `USB.usbAttributes(...)` 後手動啟用 `USBSerial`，才能讓 Windows 取得 `Remote Wakeup` 喚醒權限）
2. **進入下載模式**：先**按住 AtomS3U 側邊的小按鈕不放**，直接插上電腦 USB 孔，等內部**綠燈亮起後放開**（約 2 秒）。
3. 在 **Tools → Port** 選取新出現的 COM Port，按下左上角 **Upload（→）** 燒錄。
4. 燒錄完成後拔掉重插一次，就開始連上家裡 Wi-Fi 並每 3 秒向雲端回報心跳。

### 步驟 4：開啟 Windows + BIOS「睡眠喚醒」權限（只需設定一次）
要讓 PC 在 **睡眠（S3）** 時還能被 USB 棒叫醒，請確認這兩項設定：
1. **Windows 裝置管理員**：
   - 按右鍵開啟「裝置管理員」→ 展開「鍵盤」或「人性化介面裝置（HID）」→ 找到 AtomS3U 對應的 `HID Keyboard Device`。
   - 右鍵「內容」→「電源管理」分頁 → 勾選 **「允許這個裝置喚醒電腦」**。
2. **主機板 BIOS**：
   - 開機按 `Del` / `F2` 進 BIOS → 找到電源設定（Power Management / APM / Wake Up Event）。
   - 開啟 **USB Wake Support / Wake by USB Keyboard**，並將 **ErP Ready** 設為 **Disabled**（否則主機板睡眠時會斷掉 USB 5V 電源）。
3. **Windows 電源按鈕行為（遠端睡眠必設）**：
   - 開啟「控制台 → 硬體和音效 → 電源選項 → 選擇按下電源按鈕時的行為」（或執行 `powercfg /query SCHEME_CURRENT SUB_BUTTONS SBUTTONACTION`）。
   - 確認 **「按下睡眠按鈕時」**（接上電源 / 使用電池）設為 **「睡眠」**（而非「不進行動作」），否則 Windows 收到 HID System Sleep 按鍵會略過不睡。

### 步驟 5：打開手機實測
1. 手機打開 **https://43-133-44-216.sslip.io/wake/**。
2. 展開「存取密碼與本機設定」，輸入同一組 `WAKE_API_TOKEN` 並按「儲存並測試連線」。
3. 看到頂部綠燈亮起 **「USB 喚醒器在線」** 後：
   - 點 **紫／綠／藍** 測試桌邊 RGB 燈是否同步變色。
   - 點 **遠端鎖定螢幕（Win + L）** 確認電腦立刻鎖屏。
   - 點 **讓這台 PC 進入睡眠**（經二次確認＋5 秒自動取消防誤觸），韌體（`v1.2.1`）會先閃藍紫燈並回報雲端成功，再送出 Windows 相容的 `HID_VARIABLE` 硬體系統睡眠鍵（System Sleep `0x82` / bit1 `0x02`）。
   - 讓電腦進入睡眠，再用手機點 **喚醒這台 PC** 實測喚醒！
