"""Needs You single-decision inbox & read-only repo hygiene scanner (plain-language edition)."""

from __future__ import annotations

import argparse
import ast
import html
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

DEFAULT_API_URL = "https://dashboard.43-133-44-216.sslip.io/api/state"
DEFAULT_DASHBOARD_URL = "https://dashboard.43-133-44-216.sslip.io/sprint"
DEFAULT_REPO = Path(r"F:\github\finlab-stock-analyzer")

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "venv",
    "__pycache__",
    ".claude",
    "dist",
    "build",
    ".pytest_cache",
}
JUNK_NAMES = {"nul", "thumbs.db", ".ds_store"}
JUNK_SUFFIXES = (".tmp", ".bak", ".orig", ".swp")

AREA_LABELS: list[tuple[str, str]] = [
    ("deploy/portal/share/math-study-method", "分享站《數學讀書法》教學頁"),
    ("deploy/portal/share/", "知識分享站（/share/ 課程與樣式）"),
    ("deploy/portal/morning-revival/", "晨興聖言每週網頁"),
    ("deploy/portal/xiaoqing/", "賽博伴侶小晴網頁版"),
    ("deploy/portal/", "個人入口網站（首頁與共用主題）"),
    ("agent-dashboard/", "工作儀表板（3D 場景與看板介面）"),
    ("kb-web/", "知識庫網站（kb-web）"),
    ("backend/", "FinLab 股票分析後端"),
    ("frontend/", "FinLab 股票分析前端"),
    ("docs/share-media-plans/", "課程宣傳片與語音旁白素材"),
    ("e2e/", "網頁自動化檢查腳本"),
    ("scripts/", "本機維運與自動化腳本"),
    (".githooks/", "版本檢查掛鉤設定"),
]

COMMIT_PHRASE_MAP: list[tuple[str, str]] = [
    ("m.steel", "修正 3D 馬戲團舞台材質錯誤"),
    ("circus 3d", "3D 馬戲團舞台"),
    ("onsen resting area", "溫泉休息區"),
    ("hide lounge bubbles", "隱藏休息區氣泡"),
    ("puppy tong", "小狗 TONG 數位分身"),
    ("outline contrast", "修正側欄大綱文字對比度與宣傳片檢查"),
    ("wcag aa contrast", "調高 6 套護眼主題文字對比度（符合閱讀標準）"),
    ("contrast", "文字對比度微調"),
    ("6 themes", "6 套護眼主題"),
    ("math-study-method", "《數學讀書法》"),
    ("16:9 collapsible outline", "16:9 寬螢幕雙欄大綱改版"),
    ("promo video", "嵌入課程宣傳短片"),
    ("gemini tts narration", "產生 AI 語音旁白與字幕時間軸"),
    ("playwright", "自動化瀏覽器檢查"),
    ("smoke", "基礎健康檢查"),
]

HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Needs You 白話決策清單 ＆ 工作區整理</title>
<style>
  :root {
    --bg-paper: #F7F5EE;
    --bg-card: #FFFFFF;
    --bg-bar: #1E293B;
    --bg-subtle: #F1EFE7;
    --ink: #111827;
    --ink-muted: #334155;
    --border: #D6D3C9;
    --teal: #0F766E;
    --teal-bg: #CCFBF1;
    --green: #166534;
    --green-bg: #DCFCE7;
    --amber: #92400E;
    --amber-bg: #FEF3C7;
    --red: #991B1B;
    --red-bg: #FEE2E2;
    --slate-bg: #E2E8F0;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg-paper);
    color: var(--ink);
    font-family: "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, -apple-system, sans-serif;
    font-size: 16px;
    line-height: 1.6;
    overflow-x: hidden;
  }
  .topbar {
    background: var(--bg-bar);
    color: #FFFFFF;
    padding: 18px 28px;
    border-bottom: 4px solid var(--teal);
  }
  .topbar-inner {
    max-width: 1560px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
  }
  .topbar h1 {
    margin: 0 0 4px 0;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 0.2px;
  }
  .topbar-meta {
    font-size: 15px;
    color: #E2E8F0;
  }
  .btn-open {
    display: inline-flex;
    align-items: center;
    padding: 11px 20px;
    border-radius: 8px;
    background: var(--teal);
    color: #FFFFFF;
    font-size: 15.5px;
    font-weight: 700;
    text-decoration: none;
  }
  .btn-open:hover { background: #115E59; }
  .container {
    max-width: 1560px;
    margin: 0 auto;
    padding: 22px 28px 48px;
  }
  .guide-banner {
    background: #FFFFFF;
    border: 1px solid var(--border);
    border-left: 5px solid var(--teal);
    border-radius: 10px;
    padding: 14px 20px;
    margin-bottom: 20px;
    font-size: 15.5px;
    color: var(--ink);
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 22px;
  }
  .kpi-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 14px 16px;
  }
  .kpi-label {
    font-size: 14.5px;
    color: var(--ink-muted);
    font-weight: 700;
  }
  .kpi-value {
    font-size: 30px;
    font-weight: 800;
    margin-top: 4px;
    color: var(--ink);
  }
  .kpi-sub {
    font-size: 14px;
    color: var(--ink-muted);
    margin-top: 2px;
  }
  .section-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 22px;
    overflow: hidden;
  }
  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding: 16px 22px;
    background: #FAF8F3;
    border-bottom: 1px solid var(--border);
  }
  .section-head h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 800;
    color: var(--ink);
  }
  .section-sub {
    width: 100%;
    font-size: 15px;
    color: var(--ink-muted);
    margin-top: 2px;
  }
  .section-body {
    padding: 18px 22px;
  }
  .badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
  }
  .b-green { background: var(--green-bg); color: var(--green); border: 1px solid #16A34A; }
  .b-amber { background: var(--amber-bg); color: var(--amber); border: 1px solid #D97706; }
  .b-red { background: var(--red-bg); color: var(--red); border: 1px solid #DC2626; }
  .b-teal { background: var(--teal-bg); color: #115E59; border: 1px solid #0F766E; }
  .b-slate { background: var(--slate-bg); color: #1E293B; border: 1px solid #64748B; }
  .inbox-zero {
    padding: 18px 20px;
    border-radius: 10px;
    background: var(--green-bg);
    border: 1px solid #16A34A;
    color: var(--green);
    font-weight: 700;
    font-size: 16px;
  }
  .info-strip {
    margin-top: 14px;
    padding: 14px 18px;
    border-radius: 10px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    font-size: 15px;
    color: var(--ink);
  }
  .error-box {
    padding: 16px 18px;
    border-radius: 10px;
    background: var(--red-bg);
    border: 1px solid #DC2626;
    color: var(--red);
    font-weight: 700;
    font-size: 15.5px;
  }
  .decision-list {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .decision-card {
    border: 1.5px solid #CBD5E1;
    border-radius: 12px;
    background: #FFFFFF;
    padding: 18px 20px;
  }
  .decision-card.is-urgent {
    border-color: #DC2626;
    background: #FFFDFD;
  }
  .decision-card-head {
    display: flex;
    flex-wrap: nowrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid #E2E8F0;
    margin-bottom: 14px;
  }
  .decision-card-head > div:first-child {
    flex: 1;
    min-width: 0;
  }
  .decision-card-head .badge {
    flex-shrink: 0;
  }
  .decision-title {
    margin: 0;
    font-size: 19px;
    font-weight: 800;
    color: var(--ink);
  }
  .decision-meta {
    font-size: 14.5px;
    color: var(--ink-muted);
    margin-top: 4px;
  }
  .plain-box {
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 8px;
    padding: 12px 16px;
    margin-bottom: 12px;
    font-size: 15.5px;
  }
  .plain-box-label {
    display: inline-block;
    font-weight: 800;
    color: var(--teal);
    margin-bottom: 4px;
    font-size: 15px;
  }
  .plain-list {
    margin: 6px 0 2px 20px;
    padding: 0;
  }
  .plain-list li {
    margin-bottom: 3px;
  }
  .question-box {
    background: #FFFBEB;
    border: 1.5px solid #F59E0B;
    border-radius: 8px;
    padding: 12px 16px;
    margin-bottom: 14px;
    font-size: 16px;
    color: #78350F;
    font-weight: 700;
  }
  .options-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .options-grid.two-opts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .option-card {
    border: 1.5px solid #CBD5E1;
    border-radius: 10px;
    padding: 13px 15px;
    background: #FFFFFF;
    font-size: 15px;
  }
  .option-card.is-recommended {
    border: 2px solid var(--teal);
    background: #F0FDFA;
  }
  .option-card.is-danger {
    border-color: #FCA5A5;
    background: #FEF2F2;
  }
  .option-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
    font-weight: 800;
    font-size: 15.5px;
    color: var(--ink);
  }
  .option-row {
    margin: 5px 0;
    font-size: 15px;
    color: var(--ink);
  }
  .option-row strong {
    color: var(--ink-muted);
  }
  .impact-safe { color: var(--green); font-weight: 700; }
  .impact-warn { color: var(--red); font-weight: 700; }
  .impact-wait { color: var(--amber); font-weight: 700; }
  details.tech-details {
    margin-top: 12px;
    font-size: 14.5px;
    color: var(--ink-muted);
  }
  details.tech-details summary {
    cursor: pointer;
    font-weight: 700;
    color: var(--ink-muted);
    user-select: none;
  }
  .tech-box {
    margin-top: 8px;
    padding: 10px 14px;
    background: var(--bg-subtle);
    border-radius: 8px;
    border: 1px solid var(--border);
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }
  th, td {
    text-align: left;
    padding: 11px 12px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }
  th {
    background: #F8F6EE;
    font-weight: 700;
    color: var(--ink);
    font-size: 14.5px;
  }
  tr:last-child td { border-bottom: none; }
  code {
    font-family: Consolas, "Cascadia Mono", monospace;
    font-size: 14px;
    background: #F1EFE7;
    color: var(--ink);
    padding: 2px 6px;
    border-radius: 4px;
    overflow-wrap: anywhere;
  }
  .topbar code {
    background: #334155;
    color: #F8FAFC;
  }
  .two-col {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }
  .muted-empty {
    color: var(--ink-muted);
    font-size: 15.5px;
    margin: 4px 0;
  }
  .safe-block {
    margin-top: 18px;
    padding: 14px 18px;
    border-radius: 10px;
    background: #F0FDF4;
    border: 1px solid #86EFAC;
  }
  .safe-block h3 {
    margin: 0 0 8px 0;
    font-size: 16.5px;
    color: var(--green);
  }
  @media (max-width: 1100px) {
    .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .options-grid, .options-grid.two-opts { grid-template-columns: 1fr; }
    .two-col { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .topbar { padding: 14px 16px; }
    .container { padding: 16px; }
    .kpi-grid { grid-template-columns: 1fr; }
    .decision-card-head { flex-wrap: wrap; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div>
      <h1>Needs You 白話決策清單 ＆ 工作區整理</h1>
      <div class="topbar-meta">檢查時間：__GENERATED_AT__ ｜ 檢查模式：__SCAN_MODE__（不會偷偷刪你任何東西）</div>
    </div>
    <a class="btn-open" href="__DASHBOARD_URL__" target="_blank" rel="noopener">開啟 Scrum 看板（一頁清零）</a>
  </div>
</header>

<main class="container">
  <div class="guide-banner">
    <strong>怎麼看這份報告：</strong>每張卡片只講 3 件事——<strong>① 裡面是什麼內容</strong>、<strong>② 要你決定什麼問題</strong>、<strong>③ 各選項選了會怎樣（會不會影響線上網站、資料會不會不見）</strong>。不用懂 Git 術語也能直接拍板。
  </div>

  <section class="kpi-grid" aria-label="關鍵指標">
    <div class="kpi-card">
      <div class="kpi-label">看板待驗收（等你點頭）</div>
      <div class="kpi-value">__CNT_REVIEW__</div>
      <div class="kpi-sub">已做完，等你檢查滿不滿意</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">看板卡關中（等你拍板）</div>
      <div class="kpi-value">__CNT_BLOCKED__</div>
      <div class="kpi-sub">卡住，等你決定方向</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">待你決定的試作工作區</div>
      <div class="kpi-value">__CNT_WT_CHECK__</div>
      <div class="kpi-sub">有尚未收進正式版的內容</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">可安全清除的空工作區</div>
      <div class="kpi-value">__CNT_WT_SAFE__</div>
      <div class="kpi-sub">已全部收進正式版，刪掉無影響</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">久未動腳本 ／ 雜檔</div>
      <div class="kpi-value">__CNT_HYGIENE__</div>
      <div class="kpi-sub">超過 __STALE_DAYS__ 天未動或暫存大檔</div>
    </div>
  </section>

  <section class="section-card">
    <div class="section-head">
      <h2>1. 看板待處理決策（__SPRINT_LABEL__）</h2>
      <span class="badge __NEEDS_BADGE_CLS__">__NEEDS_BADGE_TEXT__</span>
      <div class="section-sub">目前線上團隊送審或卡關、等 Frank 拍板的任務。</div>
    </div>
    <div class="section-body">
      __NEEDS_BODY__
    </div>
  </section>

  <section class="section-card">
    <div class="section-head">
      <h2>2. 電腦裡的暫存工作區（要不要收進正式版或清掉？）</h2>
      <span class="badge __WT_BADGE_CLS__">__WT_BADGE_TEXT__</span>
      <div class="section-sub">這些是過去派工開出來的「獨立作業資料夾」，還沒清掉。每張卡都已翻成白話內容與各選項後果。</div>
    </div>
    <div class="section-body">
      __WORKTREE_BODY__
    </div>
  </section>

  <section class="section-card">
    <div class="section-head">
      <h2>3. 超過 __STALE_DAYS__ 天沒動的小工具腳本（要留著還是收起來？）</h2>
      <span class="badge b-slate">__STALE_COUNT__ 筆</span>
      <div class="section-sub">盤點長期沒修改的輔助程式，幫你判斷是否還要留著用。</div>
    </div>
    <div class="section-body">
      __STALE_BODY__
    </div>
  </section>

  <div class="two-col">
    <section class="section-card">
      <div class="section-head">
        <h2>4. 暫存雜檔檢查</h2>
        <span class="badge b-slate">__JUNK_COUNT__ 筆</span>
      </div>
      <div class="section-body">
        __JUNK_BODY__
      </div>
    </section>

    <section class="section-card">
      <div class="section-head">
        <h2>5. 超過 __LARGE_KB__KB 的大型紀錄檔</h2>
        <span class="badge b-slate">__LARGE_COUNT__ 筆</span>
      </div>
      <div class="section-body">
        __LARGE_BODY__
      </div>
    </section>
  </div>
</main>
</body>
</html>
"""


def _run_git(args: list[str], cwd: Path) -> tuple[int, str, str]:
    proc = subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def _resolve_repo_root(repo_arg: str | None) -> Path:
    if repo_arg:
        return Path(repo_arg).expanduser().resolve()
    if DEFAULT_REPO.exists():
        return DEFAULT_REPO
    rc, out, _ = _run_git(["rev-parse", "--git-common-dir"], Path.cwd())
    if rc == 0 and out:
        common = Path(out).resolve()
        if common.name == ".git":
            return common.parent
    return Path.cwd().resolve()


def fetch_dashboard_state(api_url: str) -> tuple[dict[str, Any] | None, str]:
    req = urllib.request.Request(api_url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8")), ""
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, json.JSONDecodeError) as exc:
        return None, str(exc)


def collect_needs_you(state: dict[str, Any] | None, api_err: str) -> dict[str, Any]:
    if state is None:
        return {
            "error": api_err,
            "sprint": "",
            "review": [],
            "blocked": [],
            "in_progress": [],
        }
    agents_map = {a.get("id", ""): a.get("name", a.get("id", "")) for a in state.get("agents", [])}
    tasks = state.get("tasks", [])
    sprint_obj = state.get("sprint") or {}
    sprint_label = sprint_obj.get("id") or sprint_obj.get("name") or "本期 Sprint"

    def enrich(t: dict[str, Any]) -> dict[str, Any]:
        aid = t.get("agentId", "")
        return {
            "id": t.get("id", ""),
            "title": t.get("title", ""),
            "description": t.get("description", ""),
            "reviewNote": t.get("reviewNote", ""),
            "approvalNote": t.get("approvalNote", ""),
            "status": t.get("status", ""),
            "priority": t.get("priority", "P1"),
            "site": t.get("site", "全局"),
            "agent": agents_map.get(aid, aid),
            "branch": t.get("branch", ""),
            "updatedAt": t.get("updatedAt", ""),
            "hasReport": bool(t.get("hasReport")),
        }

    review = [enrich(t) for t in tasks if t.get("status") == "review"]
    blocked = [enrich(t) for t in tasks if t.get("status") == "blocked"]
    in_progress = [enrich(t) for t in tasks if t.get("status") == "in_progress"]
    return {
        "error": "",
        "sprint": sprint_label,
        "review": review,
        "blocked": blocked,
        "in_progress": in_progress,
    }


def _parse_porcelain_worktrees(repo: Path) -> list[dict[str, str]]:
    rc, out, _ = _run_git(["worktree", "list", "--porcelain"], repo)
    if rc != 0:
        return []
    entries: list[dict[str, str]] = []
    current: dict[str, str] = {}
    for line in out.splitlines():
        s = line.strip()
        if not s:
            if current:
                entries.append(current)
                current = {}
            continue
        if s.startswith("worktree "):
            current["path"] = s[9:].strip()
        elif s.startswith("HEAD "):
            current["head"] = s[5:].strip()
        elif s.startswith("branch "):
            current["branch"] = s[7:].strip().removeprefix("refs/heads/")
        elif s == "detached":
            current["branch"] = "(detached)"
    if current:
        entries.append(current)
    return entries


def _map_paths_to_areas(paths: list[str]) -> list[str]:
    matched_idx: list[tuple[int, str]] = []
    seen: set[str] = set()
    for p in paths:
        norm = p.replace("\\", "/")
        found_idx = len(AREA_LABELS)
        found_label = ""
        for idx, (prefix, label) in enumerate(AREA_LABELS):
            if prefix in norm:
                found_idx = idx
                found_label = label
                break
        if not found_label:
            top = norm.split("/")[0] if "/" in norm else norm
            found_label = f"專案檔案（{top}）"
        if found_label not in seen:
            seen.add(found_label)
            matched_idx.append((found_idx, found_label))
    matched_idx.sort(key=lambda item: item[0])
    return [label for _, label in matched_idx]


def _strip_commit_prefix(subject: str) -> str:
    return re.sub(r"^[a-zA-Z]+(?:\([^)]+\))?:\s*", "", subject).strip()


def _has_cjk(text: str) -> bool:
    return any("\u4e00" <= ch <= "\u9fff" for ch in text)


def _translate_commit_to_plain(subject: str) -> str:
    body = _strip_commit_prefix(subject)
    if _has_cjk(body):
        return body
    lower = body.lower()
    hits: list[str] = []
    for eng, zh in COMMIT_PHRASE_MAP:
        if eng in lower and zh not in hits:
            hits.append(zh)
    if hits:
        return "、".join(hits)
    return f"程式或設定調整（{body}）"


def _build_worktree_plain_info(
    *,
    branch: str,
    areas: list[str],
    commit_subjects: list[str],
    dirty_files: list[str],
    merged: bool,
    ahead: int,
    exists: bool,
    is_cwd: bool,
) -> dict[str, Any]:
    area_main = areas[0] if areas else "專案設定或文件"
    plain_commits = [_translate_commit_to_plain(s) for s in commit_subjects]

    # 產生一眼看得懂的白話名稱
    joined_commits = " ".join(commit_subjects).lower()
    if not commit_subjects and not dirty_files:
        plain_title = f"{area_main}（空白／已收進正式版的工作區）"
    elif len(plain_commits) == 1 and _has_cjk(_strip_commit_prefix(commit_subjects[0])):
        plain_title = f"{area_main}：{_strip_commit_prefix(commit_subjects[0])}"
    elif "circus" in joined_commits or "onsen" in joined_commits or "tong" in joined_commits:
        plain_title = "工作儀表板：3D 馬戲團舞台、溫泉休息區與小狗分身試作版"
    elif "math-study-method" in joined_commits or "math promo" in joined_commits:
        plain_title = "分享站《數學讀書法》：16:9 雙欄大綱改版與宣傳短片"
    elif "contrast" in joined_commits and "share" in joined_commits:
        plain_title = "知識分享站：調高 6 套護眼主題文字對比度與自動檢查"
    elif plain_commits:
        first_short = plain_commits[0].split("（原紀錄：")[0]
        plain_title = f"{area_main}：{first_short}"
    else:
        plain_title = f"{area_main}（有 {len(dirty_files)} 個未存檔修改）"

    # 產生「裡面是什麼」白話摘要
    summary_parts: list[str] = []
    if not exists:
        summary_parts.append("這個工作區的資料夾已經不存在，只剩下一筆空紀錄。")
    else:
        if areas:
            summary_parts.append(f"這個資料夾改動了「{'、'.join(areas[:3])}」。")
        if merged:
            summary_parts.append("裡面的版本紀錄都已經收進正式版了。")
        elif ahead > 0:
            summary_parts.append(f"裡面有 {ahead} 筆已經做好、但還沒合進正式版的修改。")
        if dirty_files:
            summary_parts.append(f"另外還有 {len(dirty_files)} 個檔案只有本機暫存修改、還沒存進版本紀錄。")
        if is_cwd:
            summary_parts.append("（註：目前這份巡檢報告就是從這個資料夾跑出來的，系統會自動保護不會刪它。）")

    # 產生「要你決定的事」1 句白話問句
    if not exists:
        question = "資料夾早就已經不在電腦裡了，請問要不要順手清掉這筆殘留紀錄？"
    elif merged and dirty_files:
        question = f"正式版已經有這份內容了，但這裡還留著 {len(dirty_files)} 個未存檔檔案，請問你要保留檢查，還是直接清掉？"
    elif not merged and dirty_files:
        question = f"這份試作還沒合回正式版，而且還有 {len(dirty_files)} 個未存檔修改，請問你要先留著、確認收進正式版，還是直接不要了？"
    elif not merged:
        question = f"這 {ahead} 筆已經做好的成果目前只放在這個暫存資料夾裡（還沒收進正式版），請問你要合回正式版、先留著，還是直接刪掉？"
    else:
        question = "這裡面所有內容都已經安全存進正式版，沒有任何未存檔修改，確認可以清掉嗎？"

    # 建議選項（依真實風險動態給建議）
    if is_cwd:
        recommended = "A"
    elif merged and not dirty_files:
        recommended = "B"
    elif not merged and dirty_files:
        recommended = "A"
    elif not merged:
        recommended = "C"
    else:
        recommended = "A"

    return {
        "plainTitle": plain_title,
        "plainSummary": "".join(summary_parts),
        "plainCommits": plain_commits,
        "areas": areas,
        "question": question,
        "recommended": recommended,
    }


def scan_worktrees(repo: Path, prune_merged_clean: bool) -> list[dict[str, Any]]:
    entries = _parse_porcelain_worktrees(repo)
    repo_resolved = repo.resolve()
    cwd_resolved = Path.cwd().resolve()
    results: list[dict[str, Any]] = []

    for idx, entry in enumerate(entries):
        wt_path = Path(entry.get("path", "")).resolve()
        if idx == 0 or wt_path == repo_resolved:
            continue

        branch = entry.get("branch", "(unknown)")
        head = entry.get("head", "")
        exists = wt_path.exists()
        is_cwd = wt_path == cwd_resolved or cwd_resolved.is_relative_to(wt_path)

        dirty_files: list[str] = []
        if exists:
            rc_st, out_st, _ = _run_git(["status", "--porcelain"], wt_path)
            if rc_st == 0 and out_st:
                for ln in out_st.splitlines():
                    if ln.strip():
                        cleaned_path = re.sub(r"^[MADRCU?!\s]+", "", ln).strip()
                        if " -> " in cleaned_path:
                            cleaned_path = cleaned_path.split(" -> ", 1)[1].strip()
                        dirty_files.append(cleaned_path)
        dirty_count = len(dirty_files)

        merged = False
        ahead = 0
        commit_subjects: list[str] = []
        changed_files: list[str] = []
        if head:
            rc_mb, _, _ = _run_git(["merge-base", "--is-ancestor", head, "origin/master"], repo)
            merged = rc_mb == 0
            if not merged:
                rc_log, out_log, _ = _run_git(["log", "--format=%s", f"origin/master..{head}"], repo)
                if rc_log == 0 and out_log:
                    commit_subjects = [ln.strip() for ln in out_log.splitlines() if ln.strip()]
                    ahead = len(commit_subjects)
                else:
                    rc_cnt, out_cnt, _ = _run_git(["rev-list", "--count", f"origin/master..{head}"], repo)
                    if rc_cnt == 0 and out_cnt.isdigit():
                        ahead = int(out_cnt)
                rc_diff, out_diff, _ = _run_git(["diff", "--name-only", f"origin/master...{head}"], repo)
                if rc_diff == 0 and out_diff:
                    changed_files = [ln.strip() for ln in out_diff.splitlines() if ln.strip()]

        areas = _map_paths_to_areas(changed_files + dirty_files)
        plain_info = _build_worktree_plain_info(
            branch=branch,
            areas=areas,
            commit_subjects=commit_subjects,
            dirty_files=dirty_files,
            merged=merged,
            ahead=ahead,
            exists=exists,
            is_cwd=is_cwd,
        )

        safe_to_remove = exists and merged and dirty_count == 0 and not is_cwd
        reasons: list[str] = []
        if not exists:
            reasons.append("資料夾不存在（僅殘留登錄）")
        if merged:
            reasons.append("已合併至正式版")
        else:
            reasons.append(f"尚未合進正式版（多出 {ahead} 筆提交）")
        if dirty_count > 0:
            reasons.append(f"含 {dirty_count} 個未存檔變更")
        else:
            reasons.append("無未存檔變更")
        if is_cwd:
            reasons.append("目前執行巡檢中（跳過清理）")

        pruned = False
        prune_error = ""
        if prune_merged_clean and safe_to_remove:
            rc_rm, _, err_rm = _run_git(["worktree", "remove", str(wt_path)], repo)
            if rc_rm == 0:
                pruned = True
            else:
                prune_error = err_rm

        results.append(
            {
                "path": str(wt_path),
                "branch": branch,
                "head": head[:8],
                "merged": merged,
                "ahead": ahead,
                "dirtyCount": dirty_count,
                "dirtyFiles": dirty_files[:15],
                "changedFiles": changed_files[:20],
                "commitSubjects": commit_subjects[:10],
                "plainTitle": plain_info["plainTitle"],
                "plainSummary": plain_info["plainSummary"],
                "plainCommits": plain_info["plainCommits"][:8],
                "areas": plain_info["areas"],
                "question": plain_info["question"],
                "recommended": plain_info["recommended"],
                "isCwd": is_cwd,
                "exists": exists,
                "safeToRemove": safe_to_remove,
                "pruned": pruned,
                "pruneError": prune_error,
                "reason": "；".join(reasons),
            }
        )
    return results


def _extract_script_purpose(full_path: Path) -> str:
    """從真實檔案的 docstring 或檔頭註解擷取白話用途，絕不憑空猜測。"""
    try:
        text = full_path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return "（無法讀取檔案內容，請人工確認用途）"

    suffix = full_path.suffix.lower()
    if suffix == ".py":
        try:
            tree = ast.parse(text)
            doc = ast.get_docstring(tree)
            if doc:
                first_line = next((ln.strip() for ln in doc.splitlines() if ln.strip()), "")
                if first_line:
                    return first_line
        except SyntaxError:
            pass

    if suffix == ".ps1":
        m = re.search(r"\.SYNOPSIS\s*\n\s*(.+)", text, re.IGNORECASE)
        if m:
            syn = m.group(1).strip()
            if "run finlab stock analyzer locally" in syn.lower():
                return "在本機電腦模擬啟動 FinLab 網站（開發測試用，不影響正式站）"
            return syn

    for raw in text.splitlines()[:25]:
        ln = raw.strip()
        if not ln or ln.startswith("#!") or ln.startswith("<#") or ln.startswith("set "):
            continue
        if ln.startswith("#"):
            cleaned = ln.lstrip("#").strip()
            if cleaned:
                return cleaned
        if ln.startswith('"""') or ln.startswith("'''"):
            cleaned = ln.strip("\"' ")
            if cleaned:
                return cleaned
    return "輔助維運／測試腳本（檔頭未寫中文說明，建議保留或請工程師確認）"


def scan_files_hygiene(repo: Path, large_kb: int, stale_days: int) -> dict[str, list[dict[str, Any]]]:
    junk_files: list[dict[str, Any]] = []
    large_files: list[dict[str, Any]] = []
    stale_scripts: list[dict[str, Any]] = []

    large_bytes = large_kb * 1024
    now_ts = datetime.now().timestamp()
    stale_seconds = stale_days * 86400

    for root_str, dirnames, filenames in os.walk(repo):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        root_path = Path(root_str)
        rel_dir = root_path.relative_to(repo)
        is_root = str(rel_dir) == "."

        for name in filenames:
            lower = name.lower()
            full_path = root_path / name
            rel_path = full_path.relative_to(repo).as_posix()

            try:
                size_bytes = full_path.stat().st_size
                mtime_ts = full_path.stat().st_mtime
            except OSError:
                size_bytes = -1
                mtime_ts = 0.0

            if lower in JUNK_NAMES or lower.endswith(JUNK_SUFFIXES) or (is_root and lower.endswith(".log")):
                junk_files.append(
                    {
                        "path": rel_path,
                        "sizeKb": round(size_bytes / 1024, 1) if size_bytes >= 0 else 0.0,
                        "note": "Windows 誤產生的空雜檔" if lower == "nul" else "暫存或備份殘留檔",
                    }
                )

            if lower.endswith((".md", ".log")) and size_bytes > large_bytes:
                large_files.append(
                    {
                        "path": rel_path,
                        "sizeKb": round(size_bytes / 1024, 1),
                    }
                )

            in_script_zone = (is_root or rel_dir.parts[0] == "scripts") and lower.endswith((".py", ".ps1", ".sh"))
            if in_script_zone and mtime_ts > 0:
                last_ts = mtime_ts
                rc_git, out_git, _ = _run_git(["log", "-1", "--format=%ct", "--", rel_path], repo)
                if rc_git == 0 and out_git.isdigit():
                    last_ts = float(out_git)
                age_days = int((now_ts - last_ts) / 86400)
                if (now_ts - last_ts) > stale_seconds:
                    stale_scripts.append(
                        {
                            "path": rel_path,
                            "daysAgo": age_days,
                            "lastDate": datetime.fromtimestamp(last_ts).strftime("%Y-%m-%d"),
                            "purpose": _extract_script_purpose(full_path),
                        }
                    )

    large_files.sort(key=lambda x: x["sizeKb"], reverse=True)
    stale_scripts.sort(key=lambda x: x["daysAgo"], reverse=True)
    return {
        "junk": junk_files,
        "large": large_files,
        "staleScripts": stale_scripts,
    }


def _render_option_card(
    *,
    label: str,
    what_happens: str,
    site_impact: str,
    site_cls: str,
    data_impact: str,
    data_cls: str,
    recommended: bool = False,
    danger: bool = False,
) -> str:
    card_cls = "option-card"
    if recommended:
        card_cls += " is-recommended"
    elif danger:
        card_cls += " is-danger"
    rec_badge = '<span class="badge b-teal">建議選項</span>' if recommended else ""
    return (
        f'<div class="{card_cls}">'
        f'<div class="option-head"><span>{html.escape(label)}</span>{rec_badge}</div>'
        f'<div class="option-row"><strong>選了會怎樣：</strong>{html.escape(what_happens)}</div>'
        f'<div class="option-row"><strong>線上網站：</strong><span class="{site_cls}">{html.escape(site_impact)}</span></div>'
        f'<div class="option-row"><strong>資料安危：</strong><span class="{data_cls}">{html.escape(data_impact)}</span></div>'
        f"</div>"
    )


def _render_needs_html(needs: dict[str, Any]) -> tuple[str, str, str]:
    if needs["error"]:
        return (
            "b-red",
            "API 連線失敗",
            f'<div class="error-box">無法讀取雲端看板：{html.escape(needs["error"])}</div>',
        )

    items = needs["blocked"] + needs["review"]
    in_prog = needs["in_progress"]
    in_prog_html = ""
    if in_prog:
        lis = "".join(
            f"<li><strong>{html.escape(t['id'])}</strong>：{html.escape(t['title'])}（負責：{html.escape(t['agent'])}）</li>"
            for t in in_prog
        )
        in_prog_html = (
            f'<div class="info-strip">'
            f'<strong>目前團隊正在進行中（{len(in_prog)} 項，不用你決定，先讓你知道進度）：</strong>'
            f'<ul class="plain-list">{lis}</ul></div>'
        )

    if not items:
        return (
            "b-green",
            "目前無待辦決策",
            '<div class="inbox-zero">目前沒有卡關或等你點頭驗收的看板任務，這一區已經清零。</div>'
            + in_prog_html,
        )

    cards: list[str] = []
    for t in items:
        st = t["status"]
        is_blocked = st == "blocked"
        badge_html = (
            '<span class="badge b-red">卡關中・等你拍板</span>'
            if is_blocked
            else '<span class="badge b-amber">已完工・等你驗收點頭</span>'
        )
        note = (t.get("reviewNote") or t.get("approvalNote") or t.get("description") or "").strip()
        what_text = f"這項任務屬於「{t['site']}」，由「{t['agent']}」負責，任務內容是「{t['title']}」。"
        if note:
            what_text += f" 目前備註：{note}"

        if is_blocked:
            question = "這項工作卡住了，請問你要讓團隊繼續推進、改方向，還是先取消？"
            opts = (
                _render_option_card(
                    label="選項 A：到看板拍板方向，繼續執行",
                    what_happens="在 Scrum 看板回覆你的決定後，團隊會立刻解鎖並繼續做完。",
                    site_impact="施工驗收前不會動到現在的線上網站",
                    site_cls="impact-safe",
                    data_impact="目前進度與資料都會完整保留",
                    data_cls="impact-safe",
                    recommended=True,
                )
                + _render_option_card(
                    label="選項 B：退回並要求改用另一種做法",
                    what_happens="請團隊重新提案或縮小範圍再做，不照目前卡住的路走。",
                    site_impact="不影響現在的線上網站",
                    site_cls="impact-safe",
                    data_impact="已做完的資料不會被直接刪掉",
                    data_cls="impact-safe",
                )
                + _render_option_card(
                    label="選項 C：這件事不做了，直接關閉",
                    what_happens="取消這張任務卡，團隊不再投入時間處理。",
                    site_impact="不影響現在的線上網站",
                    site_cls="impact-safe",
                    data_impact="僅停止這張任務，不刪除線上資料",
                    data_cls="impact-wait",
                )
            )
        else:
            question = "這項工作團隊已經做好也自檢完了，請問你實際看過後，滿不滿意？"
            opts = (
                _render_option_card(
                    label="選項 A：滿意，在看板按「通過結案」",
                    what_happens="任務正式標記完成並歸檔成成果，從你的待審清單消失。",
                    site_impact="不會再改動現在已經上線的網站",
                    site_cls="impact-safe",
                    data_impact="成果紀錄完整保存，不會遺失",
                    data_cls="impact-safe",
                    recommended=True,
                )
                + _render_option_card(
                    label="選項 B：有地方不滿意，退回修改",
                    what_happens="寫下你要改的地方，團隊會接手返工到你滿意為止。",
                    site_impact="修正完成前，線上網站維持現狀",
                    site_cls="impact-safe",
                    data_impact="不會遺失任何現有成果",
                    data_cls="impact-safe",
                )
                + _render_option_card(
                    label="選項 C：先放著，晚點再看",
                    what_happens="暫時不做決定，任務會繼續留在清單上提醒你。",
                    site_impact="不影響線上網站",
                    site_cls="impact-safe",
                    data_impact="資料不會不見",
                    data_cls="impact-safe",
                )
            )

        cards.append(
            f'<article class="decision-card{" is-urgent" if is_blocked else ""}">'
            f'<div class="decision-card-head">'
            f'<div><h3 class="decision-title">{html.escape(t["id"])}｜{html.escape(t["title"])}</h3>'
            f'<div class="decision-meta">負責：{html.escape(t["agent"])} ｜ 網站：{html.escape(t["site"])} ｜ 優先度：{html.escape(t["priority"])} ｜ 更新：{html.escape(t["updatedAt"])}</div></div>'
            f"{badge_html}</div>"
            f'<div class="plain-box"><span class="plain-box-label">① 這項工作在做什麼</span><div>{html.escape(what_text)}</div></div>'
            f'<div class="question-box">② 要你決定的事：{html.escape(question)}</div>'
            f'<div class="options-grid">{opts}</div>'
            f"</article>"
        )

    return "b-amber", f"共 {len(items)} 筆等你拍板", f'<div class="decision-list">{"".join(cards)}</div>{in_prog_html}'


def _render_worktrees_html(wts: list[dict[str, Any]]) -> tuple[str, str, str]:
    if not wts:
        return "b-green", "工作區乾淨無須決定", '<div class="inbox-zero">目前電腦裡沒有任何多餘的暫存工作區，非常乾淨。</div>'

    need_check = [w for w in wts if not w["safeToRemove"] and not w["pruned"]]
    safe_list = [w for w in wts if w["safeToRemove"] or w["pruned"]]

    cards: list[str] = []
    for idx, w in enumerate(need_check, start=1):
        rec = w["recommended"]
        badge = '<span class="badge b-teal">目前巡檢所在（已保護）</span>' if w["isCwd"] else '<span class="badge b-amber">等你拍板去留</span>'

        commits_li = "".join(f"<li>{html.escape(c)}</li>" for c in w["plainCommits"])
        commits_html = f'<ul class="plain-list">{commits_li}</ul>' if commits_li else ""

        dirty_note = ""
        if w["dirtyFiles"]:
            sample_dirty = "、".join(w["dirtyFiles"][:4])
            more = f" 等共 {w['dirtyCount']} 個檔案" if w["dirtyCount"] > 4 else ""
            dirty_note = f'<div style="margin-top:6px;"><strong>尚未存檔的檔案：</strong><code>{html.escape(sample_dirty)}</code>{html.escape(more)}</div>'

        opt_a = _render_option_card(
            label="選項 A：保留不動（先留著）",
            what_happens="這個暫存資料夾和裡面的修改原封不動留在電腦裡，之後想看或想接手都能繼續。",
            site_impact="完全不會影響現在的線上網站",
            site_cls="impact-safe",
            data_impact="所有修改都保留，不會不見",
            data_cls="impact-safe",
            recommended=(rec == "A"),
        )
        opt_b = _render_option_card(
            label="選項 B：直接刪除清理（確定不要了）",
            what_happens="把這個暫存資料夾連同裡面還沒合進正式版的修改整個刪掉，釋放磁碟空間。",
            site_impact="不會影響已經在線上的網站",
            site_cls="impact-safe",
            data_impact="⚠️ 會永久刪除這裡面未合進正式版的內容，無法復原",
            data_cls="impact-warn",
            recommended=(rec == "B"),
            danger=(rec != "B"),
        )
        opt_c = _render_option_card(
            label="選項 C：合回正式版（檢查後正式收錄）",
            what_happens="請工程團隊檢查並跑測試，確認無誤後正式收進主版本，再清掉這個暫存區。",
            site_impact="現在不影響線上站；等你點頭部署後，線上站才會更新這份功能",
            site_cls="impact-wait",
            data_impact="內容安全收進正式版，不會遺失",
            data_cls="impact-safe",
            recommended=(rec == "C"),
        )

        tech_lines = [
            f"<div><strong>分支代號：</strong><code>{html.escape(w['branch'])}</code>（{html.escape(w['head'])}）</div>",
            f"<div><strong>資料夾路徑：</strong><code>{html.escape(w['path'])}</code></div>",
            f"<div><strong>技術狀態：</strong>{html.escape(w['reason'])}</div>",
        ]
        if w["commitSubjects"]:
            tech_lines.append(
                f"<div><strong>原始提交紀錄：</strong><code>{html.escape(' ｜ '.join(w['commitSubjects']))}</code></div>"
            )
        if w["changedFiles"]:
            tech_lines.append(
                f"<div><strong>變動檔案（前 {len(w['changedFiles'])} 筆）：</strong><code>{html.escape(', '.join(w['changedFiles']))}</code></div>"
            )

        cards.append(
            f'<article class="decision-card">'
            f'<div class="decision-card-head">'
            f'<div><h3 class="decision-title">項目 {idx}｜{html.escape(w["plainTitle"])}</h3>'
            f'<div class="decision-meta">影響區域：{html.escape("、".join(w["areas"]) or "未分類")} ｜ 進度：{html.escape(w["reason"])}</div></div>'
            f"{badge}</div>"
            f'<div class="plain-box"><span class="plain-box-label">① 這裡面是什麼（白話說明）</span>'
            f'<div>{html.escape(w["plainSummary"])}</div>{commits_html}{dirty_note}</div>'
            f'<div class="question-box">② 要你決定的事：{html.escape(w["question"])}</div>'
            f'<div class="options-grid">{opt_a}{opt_b}{opt_c}</div>'
            f'<details class="tech-details"><summary>展開工程明細（給工程團隊覆核用的分支與路徑）</summary>'
            f'<div class="tech-box">{"".join(tech_lines)}</div></details>'
            f"</article>"
        )

    safe_html = ""
    if safe_list:
        lis = []
        for w in safe_list:
            st_txt = "已在本次自動清除" if w["pruned"] else "可安全清除（內容已全部收進正式版，且無未存檔修改）"
            lis.append(
                f"<li><strong>{html.escape(w['plainTitle'])}</strong> — {st_txt}（技術代號：<code>{html.escape(w['branch'])}</code>）</li>"
            )
        safe_html = (
            f'<div class="safe-block">'
            f'<h3>✅ 可直接安全清除的空工作區（共 {len(safe_list)} 個，不需擔心）</h3>'
            f'<div style="font-size:15px;">這些資料夾裡的東西都已經安全收進正式版，清除只會刪掉空殼資料夾，<strong>完全不會影響線上網站，也不會遺失任何資料</strong>。</div>'
            f'<ul class="plain-list">{"".join(lis)}</ul>'
            f"</div>"
        )

    body = (f'<div class="decision-list">{"".join(cards)}</div>' if cards else "") + safe_html
    if need_check:
        return "b-amber", f"共 {len(need_check)} 個等你決定", body
    return "b-green", f"全部 {len(safe_list)} 個皆可安全清理", body


def _render_stale_scripts_html(items: list[dict[str, Any]], stale_days: int) -> str:
    if not items:
        return f'<p class="muted-empty">太棒了，沒有超過 {stale_days} 天沒動的工具腳本。</p>'

    cards: list[str] = []
    for it in items:
        short_title = it["purpose"].split("（")[0].rstrip("。？")
        if len(short_title) > 42:
            short_title = short_title[:40] + "…"
        cards.append(
            '<article class="decision-card">'
            '<div class="decision-card-head">'
            f'<div><h3 class="decision-title">{html.escape(short_title)}</h3>'
            f'<div class="decision-meta">檔案：<code>{html.escape(it["path"])}</code> ｜ 最後修改：{html.escape(it["lastDate"])}（已經 {it["daysAgo"]} 天沒動過）</div></div>'
            '<span class="badge b-slate">長期未異動腳本</span></div>'
            '<div class="plain-box"><span class="plain-box-label">① 這支程式在做什麼</span>'
            f'<div>{html.escape(it["purpose"])}</div></div>'
            f'<div class="question-box">② 要你決定的事：這支小工具已經 {it["daysAgo"]} 天沒改過，平常還需要留著用嗎？</div>'
            '<div class="options-grid two-opts">'
            + _render_option_card(
                label="選項 A：保留不動（當作備用工具）",
                what_happens="腳本留在原位，以後想執行或參考寫法時隨時都在。",
                site_impact="完全不影響線上網站運作",
                site_cls="impact-safe",
                data_impact="工具檔案完整保留",
                data_cls="impact-safe",
                recommended=True,
            )
            + _render_option_card(
                label="選項 B：確認不需要了，刪除或封存",
                what_happens="從專案移除（或移到封存資料夾），讓資料夾更精簡。",
                site_impact="通常不影響線上網站（僅本機輔助工具）",
                site_cls="impact-safe",
                data_impact="⚠️ 若是未追蹤本機檔案，刪除後無法直接找回",
                data_cls="impact-warn",
            )
            + "</div></article>"
        )
    return f'<div class="decision-list">{"".join(cards)}</div>'


def _render_simple_table(items: list[dict[str, Any]], empty_msg: str, cols: list[tuple[str, str]]) -> str:
    if not items:
        return f'<p class="muted-empty">{html.escape(empty_msg)}</p>'
    ths = "".join(f"<th>{html.escape(label)}</th>" for _, label in cols)
    trs = []
    for it in items:
        tds = []
        for key, _ in cols:
            val = str(it.get(key, ""))
            if key == "path":
                tds.append(f"<td><code>{html.escape(val)}</code></td>")
            else:
                tds.append(f"<td>{html.escape(val)}</td>")
        trs.append("<tr>" + "".join(tds) + "</tr>")
    return f"<table><thead><tr>{ths}</tr></thead><tbody>{''.join(trs)}</tbody></table>"


def build_html_report(
    *,
    repo: Path,
    dashboard_url: str,
    needs: dict[str, Any],
    worktrees: list[dict[str, Any]],
    files: dict[str, list[dict[str, Any]]],
    large_kb: int,
    stale_days: int,
    pruned_mode: bool,
) -> str:
    wt_safe = sum(1 for w in worktrees if w["safeToRemove"])
    wt_check = len(worktrees) - wt_safe
    needs_cls, needs_txt, needs_body = _render_needs_html(needs)
    wt_cls, wt_txt, wt_body = _render_worktrees_html(worktrees)

    junk_body = _render_simple_table(
        files["junk"],
        "沒有發現暫存雜檔，很乾淨。",
        [("path", "檔案位置"), ("sizeKb", "大小 (KB)"), ("note", "白話說明")],
    )
    large_body = _render_simple_table(
        files["large"],
        f"沒有超過 {large_kb}KB 的大型紀錄檔，很乾淨。",
        [("path", "檔案位置"), ("sizeKb", "大小 (KB)")],
    )
    stale_body = _render_stale_scripts_html(files["staleScripts"], stale_days)

    replacements = {
        "__GENERATED_AT__": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "__REPO_PATH__": html.escape(str(repo)),
        "__SCAN_MODE__": "已允許自動清理空白工作區" if pruned_mode else "100% 唯讀安全盤點",
        "__DASHBOARD_URL__": html.escape(dashboard_url, quote=True),
        "__CNT_REVIEW__": str(len(needs["review"])),
        "__CNT_BLOCKED__": str(len(needs["blocked"])),
        "__CNT_WT_SAFE__": str(wt_safe),
        "__CNT_WT_CHECK__": str(wt_check),
        "__LARGE_KB__": str(large_kb),
        "__STALE_DAYS__": str(stale_days),
        "__CNT_HYGIENE__": str(len(files["staleScripts"]) + len(files["junk"]) + len(files["large"])),
        "__SPRINT_LABEL__": html.escape(needs["sprint"] or "雲端看板"),
        "__NEEDS_BADGE_CLS__": needs_cls,
        "__NEEDS_BADGE_TEXT__": html.escape(needs_txt),
        "__NEEDS_BODY__": needs_body,
        "__WT_BADGE_CLS__": wt_cls,
        "__WT_BADGE_TEXT__": html.escape(wt_txt),
        "__WORKTREE_BODY__": wt_body,
        "__JUNK_COUNT__": str(len(files["junk"])),
        "__JUNK_BODY__": junk_body,
        "__LARGE_COUNT__": str(len(files["large"])),
        "__LARGE_BODY__": large_body,
        "__STALE_COUNT__": str(len(files["staleScripts"])),
        "__STALE_BODY__": stale_body,
    }
    doc = HTML_TEMPLATE
    for token, val in replacements.items():
        doc = doc.replace(token, val)
    return doc


def print_summary(
    needs: dict[str, Any],
    worktrees: list[dict[str, Any]],
    files: dict[str, list[dict[str, Any]]],
    large_kb: int,
    stale_days: int,
) -> None:
    print("=== Needs You 白話決策清單 ===")
    if needs["error"]:
        print(f"[WARN] 無法連線看板：{needs['error']}")
    else:
        print(
            f"看板期別: {needs['sprint']} | 待驗收(review): {len(needs['review'])} 筆 | 卡關(blocked): {len(needs['blocked'])} 筆 | 進行中: {len(needs['in_progress'])} 筆"
        )
        for t in needs["blocked"] + needs["review"]:
            print(f"  - [{t['status']}] {t['id']} ({t['site']}/{t['agent']}) {t['title']}")
        if not needs["blocked"] and not needs["review"]:
            print("  - 目前無待驗收或卡關項目（Inbox Zero）。")

    print("\n=== 暫存工作區（白話盤點） ===")
    safe_wts = [w for w in worktrees if w["safeToRemove"]]
    check_wts = [w for w in worktrees if not w["safeToRemove"]]
    print(f"共 {len(worktrees)} 個附屬工作區（可安全清除 {len(safe_wts)} / 等你決定 {len(check_wts)}）")
    for w in worktrees:
        tag = "已清除" if w["pruned"] else ("可安全清除" if w["safeToRemove"] else "等你決定")
        print(f"  - [{tag}] {w['plainTitle']}")
        print(f"      內容：{w['plainSummary']}")
        print(f"      決策：{w['question']}（建議選項：{w['recommended']}）")

    print(f"\n雜檔／暫存檔：{len(files['junk'])} 筆")
    for j in files["junk"]:
        print(f"  - {j['path']} ({j['sizeKb']} KB, {j['note']})")

    print(f"大型 .md/.log（>{large_kb}KB）：{len(files['large'])} 筆")
    for lf in files["large"][:15]:
        print(f"  - {lf['path']} ({lf['sizeKb']} KB)")

    print(f"超過 {stale_days} 天未異動腳本：{len(files['staleScripts'])} 筆")
    for sc in files["staleScripts"][:15]:
        print(f"  - {sc['path']}（{sc['daysAgo']} 天沒動）：{sc['purpose']}")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="彙整看板 Needs You 白話決策清單並進行唯讀工作區斷捨離盤點"
    )
    parser.add_argument("--api-url", default=DEFAULT_API_URL, help="雲端看板 /api/state 網址")
    parser.add_argument("--dashboard-url", default=DEFAULT_DASHBOARD_URL, help="Scrum 看板網址")
    parser.add_argument("--repo", default="", help="Git 主倉庫路徑（預設自動偵測）")
    parser.add_argument("--html-out", default="", help="選配：輸出白話護眼 HTML 報表路徑")
    parser.add_argument("--json-out", default="", help="選配：輸出 JSON 掃描結果路徑")
    parser.add_argument("--large-kb", type=int, default=100, help="大型 .md/.log 門檻（KB，預設 100）")
    parser.add_argument("--stale-days", type=int, default=30, help="長期未異動腳本門檻（天，預設 30）")
    parser.add_argument(
        "--prune-merged-clean",
        action="store_true",
        help="明確指定時，才安全移除已合併 origin/master 且 0 未提交變更的 worktree",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    args = parse_args(argv)
    repo = _resolve_repo_root(args.repo or None)

    state, api_err = fetch_dashboard_state(args.api_url)
    needs = collect_needs_you(state, api_err)
    worktrees = scan_worktrees(repo, prune_merged_clean=args.prune_merged_clean)
    files = scan_files_hygiene(repo, large_kb=args.large_kb, stale_days=args.stale_days)

    print_summary(needs, worktrees, files, large_kb=args.large_kb, stale_days=args.stale_days)

    if args.json_out:
        json_path = Path(args.json_out).expanduser().resolve()
        json_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "generatedAt": datetime.now().isoformat(timespec="seconds"),
            "repo": str(repo),
            "needsYou": needs,
            "worktrees": worktrees,
            "files": files,
        }
        json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\n[OK] 已輸出 JSON 報表：{json_path}")

    if args.html_out:
        html_path = Path(args.html_out).expanduser().resolve()
        html_path.parent.mkdir(parents=True, exist_ok=True)
        doc = build_html_report(
            repo=repo,
            dashboard_url=args.dashboard_url,
            needs=needs,
            worktrees=worktrees,
            files=files,
            large_kb=args.large_kb,
            stale_days=args.stale_days,
            pruned_mode=args.prune_merged_clean,
        )
        html_path.write_text(doc, encoding="utf-8")
        print(f"[OK] 已輸出 HTML 報表：{html_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
