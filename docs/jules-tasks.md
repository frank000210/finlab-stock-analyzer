# Google Jules 非同步維護任務清單（Backlog）與 PR 驗收規範

本清單專為 Google AI Pro 附帶之非同步工程代理 **Google Jules** 整理。篩選原則為「**純函式、邊界明確、零外部網路依賴、低合併衝突風險**」，適合交給 Jules 在背景開分支實作並發 PR。

---

## 一、Jules 鐵律（寫在所有 Prompt 開頭或 Repo 規範）

1. **禁止碰觸敏感與環境檔**：不得讀取、修改或輸出 `.env`、`secrets/`、`deploy/`、`scripts/`、`.githooks/`。
2. **測試嚴禁消耗外部額度**：單元測試必須 100% 離線執行（Mock 或合成 DataFrame／dict），**嚴禁呼叫 FinMind、Yahoo Finance、Google API 或真實 MongoDB**。
3. **繁體中文一致**：註解、測試名稱與錯誤訊息沿用台灣繁體中文，遵守專案既有設計與邊界檢查，不擅自更改 API 合約。
4. **強制合併閘門（PR Merge Gate）**：Jules 發出的任何 PR 在合進 `master` 前，必須由工頭在本機抓下分支：
   - 跑完後端單元測試（`pytest backend/tests`）
   - 若有動到前端或設定，在 WSL Docker 重建並跑完 `e2e/` 整套 Playwright（嚴禁 `--no-verify`）
   - 確認通過後才允許合併並由 `deploy/scripts/ship.sh` 部署。

---

## 二、低風險任務卡片（依優先序）

### J-01｜補齊回測績效指標計算單元測試（P1・極低風險）
- **目標檔案**：`backend/app/backtest/metrics.py`（100 行）
- **產出檔案**：`backend/tests/test_backtest_metrics.py`
- **驗收指令**：`python -m pytest backend/tests/test_backtest_metrics.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/backtest/metrics.py` and existing tests in `backend/tests/test_etf_compare.py` to match the repo's pytest style.
  Create `backend/tests/test_backtest_metrics.py` with thorough offline unit tests covering all public metric calculation functions in `metrics.py` (total return, CAGR, Sharpe ratio, max drawdown, win rate, profit factor, zero/empty equity curve, single-point curve, flat zero-volatility returns, negative returns).
  Do NOT modify `backend/app/backtest/metrics.py` unless fixing a clearly documented division-by-zero edge case (explain in PR if touched). Run `python -m pytest backend/tests/test_backtest_metrics.py -v` before finishing.
  ```

### J-02｜補齊自訂回測表達式語言解析器單元測試與安全邊界測試（P1・低風險）
- **目標檔案**：`backend/app/backtest/expr_lang.py`（372 行）
- **產出檔案**：`backend/tests/test_expr_lang.py`
- **驗收指令**：`python -m pytest backend/tests/test_expr_lang.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/backtest/expr_lang.py` carefully. Create `backend/tests/test_expr_lang.py` testing:
  1. Valid indicator/price expressions and expected boolean/numeric evaluation on a small synthetic OHLCV pandas DataFrame.
  2. Safety boundaries: reject disallowed AST nodes, attribute access, dunder names, imports, arbitrary function calls, or overly deep/long expressions.
  3. Malformed syntax errors produce clear ValueError/validation messages rather than unhandled exceptions.
  Keep tests completely offline and fast. Verify with `python -m pytest backend/tests/test_expr_lang.py -v`.
  ```

### J-03｜補齊籌碼健康分數與融資訊號計算單元測試（P1・低風險）
- **目標檔案**：`backend/app/analysis/chip_health.py`（85 行）、`backend/app/analysis/chip_signals.py`（203 行）
- **產出檔案**：`backend/tests/test_chip_analysis_unit.py`
- **驗收指令**：`python -m pytest backend/tests/test_chip_analysis_unit.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/analysis/chip_health.py` and `backend/app/analysis/chip_signals.py`.
  Write offline unit tests in `backend/tests/test_chip_analysis_unit.py` using synthetic fixture data (zero MongoDB/FinMind calls) covering health score clamping (0-100), margin ratio calculation, missing/sparse data handling, and signal edge cases.
  Run `python -m pytest backend/tests/test_chip_analysis_unit.py -v`.
  ```

### J-04｜補齊技術指標與季節性純計算模組單元測試（P2・低風險）
- **目標檔案**：`backend/app/analysis/technical.py`（246 行）、`backend/app/analysis/seasonal.py`（277 行）
- **產出檔案**：`backend/tests/test_technical_seasonal.py`
- **驗收指令**：`python -m pytest backend/tests/test_technical_seasonal.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/analysis/technical.py` and `backend/app/analysis/seasonal.py`.
  Inspect which pure helper functions can be tested directly with synthetic DataFrames/dicts without hitting MongoDB or FinMind.
  Add `backend/tests/test_technical_seasonal.py` verifying indicator values, short/empty input series, NaN safety, and monthly seasonality aggregation. Run pytest on the new file to confirm 100% pass.
  ```

### J-05｜補齊信號規則引擎（Signal Rules Engine）離線單元測試（P2・低風險）
- **目標檔案**：`backend/app/signal_rules/engine.py`（335 行）
- **產出檔案**：`backend/tests/test_signal_rules_engine.py`
- **驗收指令**：`python -m pytest backend/tests/test_signal_rules_engine.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/signal_rules/engine.py`. Add offline unit tests in `backend/tests/test_signal_rules_engine.py` validating rule condition evaluation, threshold operators, composite AND/OR rules, invalid/unknown operators, and malformed inputs. No database or network access allowed. Verify with `python -m pytest backend/tests/test_signal_rules_engine.py -v`.
  ```

### J-06｜補齊新聞可信度分析器純邏輯單元測試（P2・低風險）
- **目標檔案**：`backend/app/news_checker/analyzer.py`（318 行）
- **產出檔案**：`backend/tests/test_news_analyzer.py`
- **驗收指令**：`python -m pytest backend/tests/test_news_analyzer.py -v`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `backend/app/news_checker/analyzer.py`. Identify all pure text/scoring functions (non-network) and write deterministic unit tests in `backend/tests/test_news_analyzer.py` covering source tiering, sensationalism/hype detection, empty/short inputs, and boundary scores. Do not make any HTTP/LLM calls in tests.
  ```

### J-07｜前端純工具函式對帳測試（`indicators.js` / `tradeMath.js` / `csvExport.js`）（P2・中低風險）
- **目標檔案**：`frontend/src/lib/indicators.js`、`frontend/src/lib/tradeMath.js`、`frontend/src/lib/csvExport.js`
- **建議產出**：以 Node 內建 `node --test` 撰寫輕量純 ES Module 測試於 `frontend/tests/lib.test.mjs`（不更動 `package.json` 依賴）
- **驗收指令**：`node --test frontend/tests/lib.test.mjs` & `npm --prefix frontend run build`
- **可直接貼給 Jules 的 Prompt**：
  ```text
  Read `frontend/src/lib/indicators.js`, `frontend/src/lib/tradeMath.js`, and `frontend/src/lib/csvExport.js`.
  Without adding any new npm dependencies to `frontend/package.json`, add a dependency-free unit test file `frontend/tests/lib.test.mjs` using Node's built-in `node:test` and `node:assert/strict` covering SMA/KDJ edge cases, trade math R-multiple/expectancy calculations, and CSV formula-injection/quoting escaping.
  Run `node --test frontend/tests/lib.test.mjs`.
  ```

---

## 三、Jules PR 驗收 SOP（工頭執行）

1. 在獨立 worktree 拉取 Jules 分支：`git fetch origin && git checkout -b review/jules-<id> origin/<branch>`
2. 先檢視 `git diff` 確認未觸碰 `.env`、部署設定與非授權檔案，且無外部網路呼叫。
3. 執行對應單元測試：`python -m pytest backend/tests/<file>.py -v` 或 `node --test frontend/tests/lib.test.mjs`。
4. 若有改動程式本體（非純新增測試檔），重跑 `scripts/run-local.ps1` ＋ `e2e/` 完整 Playwright，全數通過才進 `master`。
