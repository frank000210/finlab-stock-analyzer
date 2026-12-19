# 從零打造「小晴」Windows 語音伴侶：AI Client 完整實作藍圖

> **給 AI Client（Antigravity / Claude Code / Cursor）的施工規格書**  
> 本文件整理自真實上線運作的 `cyber-gf` 外掛架構（已演進至第四代 Google Flow 6 秒電影分鏡＋雙服裝一鍵換裝）。直接將本文件交給你的 AI Coding Agent，即可按步驟建置一套 **Windows 零扣費、雙向即時語音、6 秒電影級動態分鏡、可口頭派工** 的個人語音伴侶系統。

---

## 0. 先講結論與系統定位

- **核心目標**：在 Windows 桌機上打造像 Siri 一樣的常駐語音中樞，待機安靜不插話、問資料立刻上網查、交代作事自動派工給 AI Agent（含代操瀏覽器），講完一句重點就安靜。
- **費用底線**：全程採 **Google AI Studio Free Tier**＋免費開源工具，不綁定付費 API 計費專案；觸及免費上限（HTTP 429）自動熔斷降級，**零扣費**。
- **技術主力**：`gemini-3.8-live`（雙向低延遲音訊）＋ `gemini-2.5-flash`（文字備援）＋ 微軟 `edge-tts` 台灣女聲（`zh-TW-HsiaoChenNeural`）＋ 本地 HTTP/WebSocket Bridge（`127.0.0.1:18765`）＋ MCP App 側邊欄介面。

---

## 1. 硬體與環境前置條件

| 項目 | 建議規格 | 說明 |
|---|---|---|
| 作業系統 | Windows 10 / 11（64-bit） | 內含 PowerShell Win32_Process 行程清理與 WASAPI/MME 音訊路由 |
| Python | 3.11 以上（建議使用 `uv` 或 `.venv`） | 執行 MCP Server、本地 Bridge、音訊處理與 Live API 串流 |
| Node.js | 20 LTS 以上 | 編譯前端 TypeScript 並打包成單一離線 `dist/companion.html` |
| FFmpeg | 系統 PATH 或 WinGet 安裝 | 解碼 Edge-TTS MP3 為 24kHz PCM，以及製作預錄 MP4 影片 |
| 麥克風／耳機 | 任一 USB 麥克風或藍牙耳機 | 內建 12x Soft AGC 與藍牙 HFP/A2DP 衝突保護 |
| API 憑證 | Google AI Studio Free Tier Key | 絕不寫入 Git 版控，僅存本機 `.env` |

### Python 核心相依套件（`requirements.txt` 參考）

```txt
google-genai>=1.10.0
mcp>=1.6.0
aiohttp>=3.10.0
edge-tts>=6.1.12
numpy>=1.26.0
sounddevice>=0.4.7
python-dotenv>=1.0.1
```

---

## 2. Google AI Studio Free Tier Key 申請 SOP（確保零扣費）

1. 前往 [Google AI Studio](https://aistudio.google.com/apikey) 並登入個人 Google 帳號。
2. 點選 **Create API Key**，選擇**未綁定任何 Cloud Billing 信用卡**的免費專案（Free of charge）。
3. 複製金鑰後，**只在本地專案根目錄建立 `.env`**（並確認 `.gitignore` 已排除 `.env`）：

```ini
# .env（嚴禁提交至 Git）
GEMINI_API_KEY=YOUR_FREE_TIER_GEMINI_API_KEY
CYBER_GF_FREE_TIER_ONLY=true
CYBER_GF_BRIDGE_HOST=127.0.0.1
CYBER_GF_BRIDGE_PORT=18765
CYBER_GF_LIVE_MODELS=gemini-3.8-live,gemini-2.5-flash-native-audio-latest
CYBER_GF_TEXT_MODELS=gemini-2.5-flash,gemini-3.5-flash-lite
CYBER_GF_TTS_VOICE=zh-TW-HsiaoChenNeural
```

4. **免費額度保護規則**：程式偵測到 `429`、`RESOURCE_EXHAUSTED`、`quota`、`rate limit` 時，立即設定 `quota_exhausted = True` 暫停 Gemini 呼叫，只保留本地免費 Edge-TTS 與 UI 互動，防止誤切付費或無限重試。

---

## 3. 完整專案目錄樹

```text
cyber-gf/
├── plugin.json                     # Antigravity Plugin 註冊資訊（名稱、版本、技能與 MCP）
├── mcp_config.json                 # MCP Server 啟動命令（stdio 指向 server/run_mcp.py）
├── .env                            # 本機私密設定（不入版控，含 YOUR_FREE_TIER_GEMINI_API_KEY）
├── .gitignore                      # 排除 .env、.venv、node_modules、*.log、relay_session.json
├── voice_prefs.json                # 持久化聲線與收音模式偏好（Zephyr / single_turn）
├── relay_session.json              # 固定 Antigravity 派工通道的 conversation_id
├── assets/
│   ├── logo.png                    # 外掛圖示（256x256）
│   ├── avatar/                     # 高解析 768x768 情緒人像（idle/happy/sad/surprised/talking/click/idle_blink）
│   ├── avatar_compact/             # 560x560 WebP 輕量人像（供側邊欄快速內嵌）
│   ├── lipsync/                    # （第一代歷史）33Hz 零露牙嘴形序列 v0~v7 + 對照表
│   ├── storyboard/                 # （第四代主力）Google Flow 6 秒電影分鏡（hanfu/ 24 支＋modern_flow/ 8 支＋storyboard_panels.json）
│   └── videos/                     # 基礎待機與動作備援影片（idle/listening/talking/praise/care/thinking.mp4）
├── server/
│   ├── __init__.py
│   ├── config.py                   # 路徑、系統提示詞（台灣繁中鎖定）、聲線清單與 429 旗標
│   ├── run_mcp.py                  # stdio MCP 入口
│   ├── mcp_server.py               # MCP Tools + UI Resource（ui://cyber-gf/companion.html）
│   ├── run_bridge.py               # 獨立背景 Bridge 入口（與 MCP 行程分離）
│   ├── ws_bridge.py                # aiohttp 本地 HTTP/WS 伺服器（127.0.0.1:18765）
│   ├── voice_engine.py             # Gemini 3.8 Live 雙向串流、非同步工具呼叫、備援降級引擎
│   ├── audio_io.py                 # 12x Soft AGC、33Hz 嘴形包絡、重採樣、藍牙 HFP/A2DP 防撞
│   ├── process_guard.py            # Windows 舊行程清理、祖先 PID 保護與獨佔驗埠
│   ├── web_search.py               # 免費多源即時查天氣／台美股／匯率／新聞
│   └── antigravity_relay.py        # 固定 Session 派工中繼＋瀏覽器任務自動委派
├── ui/
│   ├── package.json
│   ├── build.mjs                   # esbuild 打包 app.ts + template.html + WebP base64 → dist/companion.html
│   ├── template.html               # 純黑 Voice Orb＋雙槽 A/B 影片舞台＋字幕＋抽屜式設定
│   └── src/app.ts                  # WebSocket 狀態同步、雙槽零閃爍切影片、33Hz Viseme 渲染
└── dist/
    └── companion.html              # 編譯完成的單檔 MCP App 面板
```

---

## 4. 各核心模組實作規格

### 4.1 `server/mcp_server.py`（MCP App 註冊與工具介面）

- **UI Resource**：註冊 `ui://cyber-gf/companion.html`，`mime_type="text/html;profile=mcp-app"`，並在 CSP 設定 `connectDomains` 與 `resourceDomains` 允許 `http://127.0.0.1:18765` 與 `ws://127.0.0.1:18765`。
- **側邊欄與全頁入口**：在 `open_companion` 的 `meta["com.google.antigravity/ui"]["entrypoints"]` 宣告 `aux_pane`（右側邊欄）與 `global`（全頁）。
- **對外工具（Model + User 可呼叫）**：
  - `open_companion(greeting, dispatch_mode)`：呼叫 `bridge.restart_clean_bridge()` 清掉舊行程並啟動唯一新版 Bridge。
  - `speak_status(text, emotion)`：以免費 Edge-TTS 台灣女聲播報結果並驅動面板對嘴。
  - `set_emotion(emotion)`：切換人像表情（`idle` / `happy` / `sad` / `surprised` / `click`）。
  - `set_voice(live_voice, tts_voice)`：切換聲線並寫入 `voice_prefs.json`。
- **面板內部工具（`visibility: ["app"]`）**：`app_get_state`、`app_send_chat`、`app_control`，避免汙染對話主模型工具列表。

### 4.2 `server/ws_bridge.py`（本地低延遲 HTTP + WebSocket Bridge）

- 監聽 `127.0.0.1:18765`，提供：
  - `GET /health`：回傳引擎狀態、麥克風/喇叭裝置、PID 與固定 Session ID。
  - `GET /ws`：即時推送狀態事件（`rms`、`mouth_open`、`video_state`、`live_subtitle`、`active_relay`、`history`）。
  - `POST /api/control`：接收前端與 MCP 的控制命令（開關麥克風、切換影片狀態、語音預覽、切換聲線、送出文字對話）。
  - `GET /video/{name}`：支援 **HTTP `Range: bytes=`（206 Partial Content）**，讓 `<video>` 標籤零卡頓循環播放與快速 seek。
  - `GET /asset/{name}`：提供人像與圖示靜態檔，搭配安全檔名白名單防路徑穿越。

### 4.3 `server/voice_engine.py`（Gemini 3.8 Live 雙向串流核心）

- **模型與聲線**：優先連線 `gemini-3.8-live`（`v1beta`），預設女聲 `Zephyr`（實測基頻 F0 ≈ 240Hz，最貼近溫柔清甜台灣女聲語感）。
- **語言鐵則鎖定（防外語幻覺）**：
  - Live API 設定強制帶入 `language_codes=["cmn-Hant-TW", "zh-TW"]` 與 `language_code="cmn-TW"`。
  - System Prompt 明確規定：使用者只說台灣繁體中文，任何辨識成西班牙文、英文整句、日文或韓文的輸入一律視為藍牙收音雜訊；回覆嚴格限制為 **1 句 25–45 字台灣繁體中文短句，禁止結尾反問句**。
- **非同步工具呼叫（`NON_BLOCKING`）**：
  - 宣告 `web_search(query)` 與 `delegate_to_antigravity(task)` 兩個 `behavior="NON_BLOCKING"` 工具。
  - 收到工具呼叫時立即在背景執行，小晴先口頭安撫「等我一下，我幫你查一下」或「好，我交給 Antigravity 幫你處理」，拿到真實結果後再送回 Live Session 自然念出 1 句重點。
- **語意動作影片對應**：依回覆內容正則自動挑選預錄影片——關懷問候 → `care`、稱讚完成 → `praise`、查詢派工 → `thinking`、一般回覆 → `talking`、收音中 → `listening`、待機 → `idle`。
- **自動降級備援**：若 Live API 無法連線，自動退回 `gemini-2.5-flash` 文字回覆＋免費 `edge-tts`（`zh-TW-HsiaoChenNeural`，語速 `-2%`、音高 `+28Hz`）語音合成。

### 4.4 `server/audio_io.py`（12x Soft AGC、33Hz 嘴形與藍牙防撞）

- **`apply_soft_agc`（柔和自動增益）**：藍牙耳機麥克風常有極小音量（原始 RMS 僅 8–20），採目標 `target_rms=2800.0`、`max_gain=12.0` 的平滑增益（起音 `alpha=0.55`、釋放 `alpha=0.25`）與噪聲門檻保護，放大語音同時避免背景嘶嘶聲爆音。
- **`_MouthEnvelope`（33Hz 嘴形包絡追蹤）**：每 ~30ms 計算一次輸出音訊 RMS，低於門檻 `360.0` 直接俐落歸零閉嘴，上限鎖在 `0.86` 避免誇張大張口，讓對嘴自然克制。
- **`StatefulResampler`**：跨封包保留相位與前一取樣點，消除 16kHz / 24kHz / 48kHz 轉換時的「波波」爆裂聲。
- **Windows 藍牙 HFP/A2DP 防靜音機制**：若目前開啟的輸入麥克風是藍牙 Hands-Free（`Headset (型號)`），輸出**絕不可**同時路由到同型號的 `Headphones (Stereo / A2DP)`，否則 Windows 藍牙協定會自動靜音喇叭；必須成對使用 HFP 輸出或切換至實體喇叭。

### 4.5 `server/process_guard.py`（防舊行程殘留與佔埠）

- 透過單一高速 PowerShell 指令同時查詢 `Win32_Process` 與 `Get-NetTCPConnection -LocalPort 18765`。
- 建立 `protected` 白名單：目前 PID、向上 16 層祖先 PID（避免誤殺宿主 IDE 或 `uv`）、以及任何命令列含 `run_mcp.py` / `mcp_server.py` 的 stdio MCP 行程。
- 僅終止舊的 `run_bridge.py` 或佔用 `18765` 埠的殘留 Python 行程，並以 Windows `SO_EXCLUSIVEADDRUSE` 確認連接埠真正釋放後，才用 `CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP` 啟動唯一乾淨的新 Bridge。

### 4.6 `server/web_search.py`（零費用多源即時查詢）

不依賴付費搜尋 API，純以標準函式庫分流：
1. **天氣查詢**：內建台灣 22 縣市與東京／首爾／紐約等常用城市座標表，直打免費 **Open-Meteo API**（零 Geocoding 延遲），並將 WMO 天氣代碼翻譯成自然台灣繁中（如「多雲時晴」「局部短暫陣雨」）。
2. **台股／美股／匯率**：對應常見代號（`^TWII`、`2330.TW`、`0050.TW`、`NVDA`、`TWD=X`、`JPYTWD=X`、`BTC-USD`）直接抓取公開財經即時報價。
3. **新聞與一般查詢**：抓取 Google News 台灣繁中 RSS 與公開搜尋摘要，回傳精簡純文字供 Live 模型濃縮成 1 句口語回答。

### 4.7 `server/antigravity_relay.py`（固定 Session 派工與瀏覽器代操）

- 憑證管理：連線資訊（`ANTIGRAVITY_LS_ADDRESS`、`ANTIGRAVITY_CSRF_TOKEN`、`ANTIGRAVITY_PROJECT_ID`）**僅存於記憶體 `_RUNTIME_ENV` 或環境變數，絕不寫入磁碟或 log**。
- 固定通道：首次派工建立標題為「`小晴專屬派工通道（PC Siri）`」的對話，將 `conversation_id` 記於 `relay_session.json`，後續所有口頭任務全部續寫在同一對話中，保持上下文連續且不洗版側邊欄。
- **瀏覽器任務自動升級**：用正則偵測「開 Chrome / YouTube / 搜尋影片 / 播音樂 / 操作網頁」等關鍵字，自動在派工 Prompt 指示呼叫內建 `browser` subagent 於右側窗格直接操作；若當下無瀏覽器窗格，則自動以 `Start-Process chrome "<網址>"` 無縫備援。

### 4.8 第四代演出架構：Google Flow 6 秒電影分鏡、雙服裝換裝與四代演進決策

小晴的視覺演出經過四個世代的實戰迭代，建議新專案**直接採用第四代定案**，省去走彎路：

1. **第一代（33Hz 對嘴 Viseme）**：逐音節驅動 `v0–v7` 唇形容易出現突兀白牙、節拍對不上與恐怖谷；2D OpenCV 唇縫變形亦會有下唇暗條假感，已退役。
2. **第二代（方案 B：6 格→12 格漫畫靜態劇照＋3.8 秒眨眼）**：停用對嘴後手勢自然度大增，但長句對話偏「投影片切換感」。
3. **第三代（本機 LivePortrait 6 秒神經網路驅動）**：臉部自然度提升，但本機 CPU 算圖耗時且手臉交界需複雜遮罩，無法自由演出大幅度姿勢轉折。
4. **第四代（現行定案：Google Flow / Omni 1.2 Flash 6 秒電影級動態分鏡＋一鍵換裝）**：
   - **統一身分基準臉**：以同一張小晴基準臉產出 **24 支白衣古裝（`hanfu/`）＋8 支現代黑襯衫（`modern_flow/`）** 6 秒連續轉折短片（起手 → 表情轉折 → 手勢演出 → 收尾），搭配 `hanfu_idle.mp4` 待機循環。
   - **雙槽 A/B 預載 `750ms` 重疊淡化**：前端配置兩層 `<video>`，切分鏡時先在隱藏槽載入至 `readyState >= 2` 再以 `750ms` opacity 交叉淡化，徹底達成「持續有動作、零假嘴形、無黑閃」。
   - **一鍵換裝（`hanfu` / `modern`）**：在 `storyboard_panels.json` 與 `server/storyboard.py` 管理雙服裝清單，前端左下角按鈕可即時切換服裝並同步語意關鍵字配對。
   - **Web 輕量壓縮規格**：若要部署線上體驗版，可用 FFmpeg 以 `480px` 寬、`libx264 -crf 26 -an -movflags +faststart` 壓縮，34 支影片總體積可控制在 ~5 MB 內，確保秒開。

---

## 5. Windows 實戰踩雷與對策速查

| 常見地雷 | 實際症狀 | 本架構解法 |
|---|---|---|
| **藍牙 HFP / A2DP 靜音衝突** | 一開藍牙麥克風，電腦喇叭或耳機瞬間完全沒聲音 | `audio_io.py` 偵測藍牙型號 token，嚴禁 HFP 麥克風配對同裝置 A2DP 輸出 |
| **藍牙收音太小聲** | 講話 RMS 只有 10 左右，VAD 根本觸發不了 | `apply_soft_agc` 提供最高 12x 平滑增益，同時用噪聲門檻防止底噪放大 |
| **背景舊行程佔埠 `18765`** | 改完程式重開面板還是跑舊版，或出現 `Address already in use` | `process_guard.py` 啟動前自動清掉舊 `run_bridge.py` 並用 `SO_EXCLUSIVEADDRUSE` 驗埠 |
| **Live API 突發西班牙文／英文幻覺** | 環境雜音讓模型突然用西語或英語長篇回覆 | 同時在 API 鎖定 `cmn-Hant-TW`、System Prompt 設語言絕對鐵則、前端與後端過濾異常外語輸出 |
| **Edge-TTS 免費額度外誤切付費** | 怕測試太多把 Gemini API 刷爆 | `.env` 綁定無信用卡 Free Tier Key＋`CYBER_GF_FREE_TIER_ONLY=true`＋429 即刻熔斷 |

---

## 6. 給 AI Client 的直接啟動指令

將本文件放入你的專案資料夾（例如 `build-your-own-xiaoqing.md`），然後在 Antigravity / Claude Code / Cursor 中貼上以下指令：

```text
請先完整閱讀 build-your-own-xiaoqing.md，並嚴格遵守裡面的零扣費（Free Tier）與 Windows 防雷規範。
請依第 3 節目錄結構與第 4 節各模組規格，在目前工作目錄逐步建置「小晴語音伴侶」專案：
1. 先建立 Python 虛擬環境、.env.example（使用 YOUR_FREE_TIER_GEMINI_API_KEY 佔位符）與 .gitignore。
2. 實作 server/ 下的 config.py、process_guard.py、audio_io.py、web_search.py、antigravity_relay.py、voice_engine.py、ws_bridge.py、mcp_server.py。
3. 實作 ui/ 前端（純黑 Voice Orb、雙槽 A/B 影片切換、33Hz 嘴形同步、字幕與設定抽屜）並編譯出 dist/companion.html。
4. 完成後逐項跑完第 7 節驗收清單並回報結果。
```

---

## 7. 逐步驗收清單（10 項必測）

- [ ] **1. 資安檢查**：`.env` 已在 `.gitignore` 中，專案內無任何真實 API Key 或 CSRF Token 明文。
- [ ] **2. Bridge 單例驗埠**：連續呼叫 2 次 `open_companion`，`127.0.0.1:18765` 只存在 1 個 Bridge PID，無舊行程殘留。
- [ ] **3. 健康檢查通過**：`GET http://127.0.0.1:18765/health` 回傳 `ok: true` 且正確列出系統麥克風與喇叭。
- [ ] **4. 免費查詢驗證**：口頭或文字問「台北今天天氣」與「台積電股價」，1 句台灣繁中回報真實數據。
- [ ] **5. 藍牙防撞驗證**：開啟藍牙耳機麥克風後，小晴仍能正常出聲播報，無 HFP/A2DP 靜音衝突。
- [ ] **6. 語言鎖定驗證**：在輕微環境雜音下待機 1 分鐘，不主動插話，也不出現西班牙文或英文幻覺。
- [ ] **7. 雙槽影片零閃爍**：依序切換 `idle` → `listening` → `thinking` → `talking` → `praise` → `care`，畫面流暢無黑閃。
- [ ] **8. 33Hz 嘴形同步**：播報語音時唇形依音量平滑開合，句尾停頓俐落閉唇且無露牙破圖。
- [ ] **9. 固定通道派工**：口頭下達「幫我開 YouTube 找放鬆音樂」，成功寫入固定派工 Session 並口頭回報結果。
- [ ] **10. 429 零扣費熔斷**：模擬回傳 HTTP 429 時立即切換至 `quota_exhausted` 狀態並改由免費 Edge-TTS 提示，不重複扣額度。
