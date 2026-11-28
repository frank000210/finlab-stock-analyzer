# Scrum 團隊入列指南：跨裝置、跨 AI Client 協作標準（<MEMBER_ID> · <DEVICE_ID>）

> 這份指南專門給 **新同事** 或 **本人新增第二台電腦（PC / NB）** 使用。  
> 直接把這份檔案交給 **Antigravity**、**Claude Code** 或 **GitHub Copilot**，就能完成多代理人架構設定、報到連線、領單與換機交接。

---

## 1. 團隊協作模型（5 句話看懂）

1. **雲端看板是唯一真相**：所有工單、負責成員、鎖定裝置與交接備註一律存於 `<DASHBOARD_URL>`，不靠口頭記憶。
2. **一人可綁多台裝置**：每位成員有獨立身分與個人金鑰（`agm_...`），可同時在多台 PC 與 NB 報到。
3. **專屬佇列＋原子鎖單**：本機預設只拉取「指派給 `<MEMBER_ID>` 或未指派公池」的工作；領單時以 MongoDB 原子鎖定，附 30 分鐘租約防止兩人互撞。
4. **跨 PC／NB 無縫換機接手**：白天用 NB 做一半，可執行 `release`（寫下進度與 Git 分支），或直接於晚上在 PC 用 `--takeover` 接手續作。
5. **手動領單＋被動提醒**：一律先口頭對 AI 下達指令再改程式；可選配 `watch` 巡檢，只在桌面上跳通知，不在無人看管時擅自改檔。

---

## 2. 本機 3 分鐘連線初始化（適用任何 PC / NB）

先跟管理員（Frank）於 `<DASHBOARD_URL>/sprint` 的「👥 成員與裝置」取得你的 **成員 ID（例如 `<MEMBER_ID>`）** 與 **個人金鑰（`agm_...`）**。

### 步驟 A：下載零相依客戶端（只需 Python 3.9+）

```bash
# macOS / Linux
curl -fsSL "<DASHBOARD_URL>/api/client/dashboard_client.py" -o dashboard_client.py
```

```powershell
# Windows PowerShell
Invoke-WebRequest -Uri "<DASHBOARD_URL>/api/client/dashboard_client.py" -OutFile "dashboard_client.py"
```

### 步驟 B：寫入本機設定並報到上線

> 設定檔固定寫入 `~/.gemini/agent-dashboard.env`，**絕對不可提交進 Git Repository**。

```bash
python dashboard_client.py init \
  --url "<DASHBOARD_URL>" \
  --member "<MEMBER_ID>" \
  --device "<DEVICE_ID>" \
  --client antigravity \
  --token "<YOUR_MEMBER_TOKEN>"

python dashboard_client.py whoami
python dashboard_client.py register --label "<DEVICE_ID>"
```

- `--client` 依實機環境選填：`antigravity`、`claude-code`、`github-copilot` 或 `cli`。
- 白天筆電建議代號 `<MEMBER_ID>-nb`，晚上桌機建議 `<MEMBER_ID>-pc`。

---

## 3. 多代理人架構設定範本（請依使用的 AI Client 擇一貼上）

讓每台電腦上的 AI 都能以「**1 位 Orchestrator（工頭）＋ 多個專職 Sub-Agent ＋ Worktree 隔離**」模式作業。

### A. Google Antigravity 設定

於 `~/.gemini/config/plugins/team-scrum/`（或專案 `.agents/`）建立以下結構：

```text
team-scrum/
├── plugin.json
├── rules/team-workflow.md
└── agents/
    ├── frontend-agent.md
    ├── backend-agent.md
    └── qa-agent.md
```

1. **`plugin.json`**：
```json
{
  "name": "team-scrum",
  "version": "1.0.0",
  "description": "多人多裝置 Scrum 協作外掛"
}
```

2. **`rules/team-workflow.md`**（設 `trigger: always_on`）：
```markdown
---
trigger: always_on
---
1. 使用者說「收看板上的工作」或指派任務時，先跑 `python dashboard_client.py queue` 查詢，再用 `claim --id T-xxx` 鎖定再動工。
2. 主對話扮演 Orchestrator 負責拆工、檢視風險與統合；實作工作優先使用 `invoke_subagent` 搭配獨立 `branch` / `share` worktree 平行處理。
3. 長時間作業每 20 分鐘跑一次 `heartbeat --id T-xxx`；換電腦前先 git push 並跑 `release --id T-xxx --note "交接進度"`。
4. 驗收測試全過後，執行 `done --id T-xxx --note "一句話交付結果"` 與 `report-save` 上傳完整報告。
```

3. **專職子代理（例 `agents/backend-agent.md`）**：
```markdown
---
name: backend-agent
description: 負責後端 API、資料庫與自動化測試，動工時使用獨立 worktree 分支。
---
你是後端開發專員：僅修改指派模組，實作後必跑單元與整合測試並回傳驗證輸出。
```

---

### B. Claude Code 設定

於專案根目錄（或 `~/.claude/`）建立 `CLAUDE.md` 與 `.claude/agents/`：

1. **`CLAUDE.md` 協作規則**：
```markdown
## Scrum 看板協作（<MEMBER_ID> / <DEVICE_ID>）
- 接到「收工作 / pickup」指令：執行 `python dashboard_client.py queue` → `claim --id T-xxx`。
- 角色分工：主對話當工頭拆解任務，透過 sub-agent（Task tool + isolation: worktree）平行實作並跑測試。
- 換機停止前必執行 `release --id T-xxx --note "..." --branch <branch>`；完工後執行 `done --id T-xxx`。
```

2. **`.claude/agents/specialist.md`**：
```markdown
---
name: specialist
description: 專職執行單一功能模組開發與測試驗證
tools: Read, Edit, Write, Bash, Grep, Glob
---
依照主工頭拆解的範圍實作並附上實際測試結果，完成後回報變更清單與驗證輸出。
```

---

### C. GitHub Copilot（VS Code / Agent Mode）設定

1. **`.github/copilot-instructions.md`**：
```markdown
## Scrum 看板作業守則（<MEMBER_ID> / <DEVICE_ID>）
- 動手改任何檔案前，先請使用者確認或執行 `python dashboard_client.py claim --id T-xxx` 鎖單。
- 複雜工作由 `@orchestrator` 先出步驟清單與子代理分派，再交由對應 `@dev-agent` / `@qa-agent` 實作。
- 每次換台電腦或收工前，提醒使用者 push 分支並執行 `python dashboard_client.py release --id T-xxx --note "..."`。
```

2. **`.github/agents/orchestrator.agent.md`**：
```markdown
---
name: orchestrator
description: Scrum 工頭：讀取工作看板、拆解前後端與測試子任務、整理最後結案報告
tools: ['search', 'fetch', 'runCommands', 'editFiles']
---
先執行 `python dashboard_client.py queue` 取得 `<MEMBER_ID>` 待處理清單；依賴獨立的項目分派子任務處理，驗收後回報 `done`。
```

---

## 4. 每日標準領單與換機 6 步指令

| 步驟 | 何時使用 | 執行指令（CLI） | 對應 HTTP API |
| --- | --- | --- | --- |
| 1. 報到 | 剛開電腦開工 | `python dashboard_client.py register` | `POST /api/devices/register` |
| 2. 查我的單 | 問 AI 有哪些工作待辦 | `python dashboard_client.py queue` | `GET /api/dispatch/queue?assignee=<MEMBER_ID>` |
| 3. 原子領單 | 選好工作準備開工 | `python dashboard_client.py claim --id T-xxx` | `POST /api/tasks/T-xxx/claim` |
| 4. 進度續約 | 開發超過 20 分鐘 | `python dashboard_client.py heartbeat --id T-xxx --note "進行中"` | `POST /api/tasks/T-xxx/heartbeat` |
| 5. 換機接手 | NB 換 PC 或 PC 換 NB | 原機先推分支再 `release --id T-xxx --note "..." --branch ...`；新機跑 `claim --id T-xxx --takeover` | `POST /api/tasks/T-xxx/release` / `claim (takeover:true)` |
| 6. 結案回報 | 測試通過正式交付 | `python dashboard_client.py done --id T-xxx --note "已驗證上線"` ＋ `report-save` | `PATCH /api/tasks/T-xxx` ＋ `PUT /report` |

### 選配：背景巡檢僅提醒、不自動動手

```bash
# 每 60 秒檢查一次屬於 <MEMBER_ID> 的新單，僅在桌面跳通知
python dashboard_client.py watch --interval 60
```

---

## 5. 安全與協作紅線（團隊必守）

1. **金鑰不進版控**：個人金鑰 `agm_...` 只存在 `~/.gemini/agent-dashboard.env`，離職或遺失立刻由管理員撤銷重發。
2. **禁止強制跨人搶單**：系統只允許本人跨裝置 `--takeover`；同事尚在租約內的單不可強搶。
3. **換機先推分支再 `release`**：避免程式碼留在白天 NB 本機忘記推上遠端，導致晚上 PC 接手缺檔。
4. **不在看板外私下改單不回報**：工單狀態與實測輸出務必同步寫回 `/sprint` 作為雙週回顧與成果依據。
