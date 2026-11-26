# Google Deep Research 結構化研究模板與 `kb-web` 匯入流程

利用 Google AI Pro 的 **Deep Research** 執行多來源深度調研，輸出可直接對接本系統兩個知識結構：
- **模板 A**：FinLab **事件研究台**（`/events`，對應 `backend/app/analysis/event_desk.py` 的 9 項品質檢查）
- **模板 B**：知識庫 **`kb-web`（`patent` 領域）** 專利技術現況調查報告

---

## 模板 A：FinLab 事件研究台（`/events`）背景簡報

### 適用時機
在重大財經事件（FOMC、美國 CPI／非農、指標大廠法說會、重大政策／地緣衝擊）發生前後，請 Deep Research 先蒐集多來源一手事實與二三階供應鏈傳導分析，再經人員查核匯入事件研究台。

### 可直接貼進 Deep Research 的 Prompt
```text
請針對「【填寫事件名稱，例如：2026 年 12 月 FOMC 利率決議／台積電 Q4 法說】」進行深度背景研究，使用繁體中文回答，並嚴格遵守以下事實查證與結構化輸出要求：

【原則】
1. 事實與解讀嚴格分離，禁止預測絕對股價或喊目標價。
2. 每個事實必須附上來源 URL 與日期；不確定或僅為市場傳聞者，必須明確標記「confirmed: false（未獲官方證實）」。
3. 不可只依賴單一媒體，務必找到官方第一手公告／原文紀錄／交易所資料。

【請依下列 7 個區塊完整輸出】
1. 事件基本定義：event_date（當地日期）、對應台股事件前最後交易日（tw_base_date）、市場事前醞釀起始日（episode_start）。
2. 事實清單（每條標註 Tier 1 官方第一手 / Tier 2 媒體 / Tier 3 評論，至少須包含 2 個以上獨立網域來源 URL）。
3. 市場預期落差對照（Expectation）：
   - 事前預期（before）
   - 實際結果（actual）
   - 核心落差（gap，指出市場真正定價的意外之處）
4. 一至三階影響傳導地圖（Impact Map）：
   - order 1：直接衝擊標的／產業與機制
   - order 2：二階供應鏈／客戶／原物料傳導與預估遞延時間（lag）
   - order 3：三階資金面／匯率／評價倍數／政策外溢效應
5. 三情境推演（base 基準 / bull 樂觀 / bear 悲觀）：
   - 每個情境必須同時列出「觸發條件（triggers）」、「推翻條件（invalidation，明確指出看到什麼數據代表該情境失效）」與「後續追蹤指標（watch）」。
6. 後續關鍵日期清單（key_dates，附來源網址與是否為美國時間 us_time）。
7. 反面證據與目前仍未知事項（open_questions，列出刻意搜尋反對論點後的發現與現有資訊缺口）。
```

### 匯入與驗證流程
1. 取得 Deep Research 產出後，依 `backend/app/analysis/event_desk.py` 欄位組裝 JSON（可參考 `/api/v1/events/briefs/template`）。
2. 呼叫 `POST /api/v1/events/briefs/validate` 確認通過全部 **9 項品質檢查**（`tier1`、`independent`、`sourced`、`expectation`、`higher_order`、`scenarios`、`invalidation`、`key_dates`、`unknowns`）。
3. 確認無誤後由管理員權限寫入 `/events`，並同步用 `kb_write(domain="finlab", ...)` 存留研究底稿。

---

## 模板 B：專利技術現況調查（匯入 `kb-web` `patent` 領域）

### 適用時機
委託或研究新技術領域前，請 Deep Research 建立符合專利工程師標準的技術分類樹與檢索骨架，後續匯入 `kb-web` 供檢索與撰寫報告參照。

### 可直接貼進 Deep Research 的 Prompt
```text
請針對「【填寫技術主題，例如：伺服器液冷快接頭／板式熱交換器雙相流控制】」產出一份專利技術現況調查底稿，使用台灣繁體中文，所有數據、專利號與公司名稱必須附上可查證來源 URL，禁止臆測數字。

【請依下列 5 個章節結構輸出】
1. 專利用語階層定義：
   - 核心上位詞（Broad/Genus terms）
   - 中位技術分支（Technical sub-branches）
   - 下位具體結構／材料／演算法名詞（Specific embodiments）與常見同位／等位替換詞（供 CPC/IPC 檢索展開用）。
2. 核心技術痛點與演進脈絡（問題 Problem → 傳統方案瓶頸 → 新世代改良路徑）。
3. 技術功效矩陣分類建議（建議可切分的技術手段維度 vs 解決效能維度）。
4. 主要申請人與專利地圖輪廓（領先廠商、研發重心轉移、關鍵高被引家族／標準專利代表案例，僅列查得到公開案號者）。
5. 文義侵權與迴避設計觀察重點（該領域常見必要技術特徵、關鍵請求項限制元件與潛在設計繞道空間）。
```

### 匯入 `kb-web` SOP
1. 人工抽核關鍵專利號與公司數據是否與原文一致（排除引用幻覺）。
2. 透過 `kb_write`（或 `kb-web` 後台）匯入：
   - `domain`：`"patent"`（若為投資產業鏈調查改用 `"fin"` 或 `"finlab"`）
   - `title`：建議格式 `patent-survey-YYYY-MM-DD-<技術簡稱>`
   - 文首標註研究日期與來源清單，之後即可於 `https://kb.43-133-44-216.sslip.io` 以 RAG 問答與報告產製流程調用。
