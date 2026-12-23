"""Needs You single-decision inbox & read-only repo hygiene scanner."""

from __future__ import annotations

import argparse
import html
import json
import os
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

HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Needs You 決策清單與斷捨離巡檢</title>
<style>
  :root {
    --bg-paper: #F7F5EE;
    --bg-card: #FFFFFF;
    --bg-bar: #1E293B;
    --bg-subtle: #F1EFE7;
    --ink: #1A202C;
    --ink-muted: #475569;
    --border: #D6D3C9;
    --teal: #0F766E;
    --green: #166534;
    --green-bg: #DCFCE7;
    --amber: #B45309;
    --amber-bg: #FEF3C7;
    --red: #B91C1C;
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
    line-height: 1.55;
    overflow-x: hidden;
  }
  .topbar {
    background: var(--bg-bar);
    color: #FFFFFF;
    padding: 16px 28px;
    border-bottom: 3px solid var(--teal);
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
    font-size: 22px;
    font-weight: 700;
  }
  .topbar-meta {
    font-size: 14px;
    color: #CBD5E1;
  }
  .btn-open {
    display: inline-flex;
    align-items: center;
    padding: 10px 18px;
    border-radius: 8px;
    background: var(--teal);
    color: #FFFFFF;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
  }
  .btn-open:hover { background: #115E59; }
  .container {
    max-width: 1560px;
    margin: 0 auto;
    padding: 20px 28px 40px;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 20px;
  }
  .kpi-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 14px 16px;
  }
  .kpi-label {
    font-size: 14px;
    color: var(--ink-muted);
    font-weight: 700;
  }
  .kpi-value {
    font-size: 28px;
    font-weight: 800;
    margin-top: 4px;
    color: var(--ink);
  }
  .kpi-sub {
    font-size: 13.5px;
    color: var(--ink-muted);
    margin-top: 2px;
  }
  .section-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    margin-bottom: 20px;
    overflow: hidden;
  }
  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding: 14px 20px;
    background: #FAF8F3;
    border-bottom: 1px solid var(--border);
  }
  .section-head h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
  }
  .section-body {
    padding: 16px 20px;
  }
  .badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 13.5px;
    font-weight: 700;
    white-space: nowrap;
  }
  .b-green { background: var(--green-bg); color: var(--green); border: 1px solid #22C55E; }
  .b-amber { background: var(--amber-bg); color: var(--amber); border: 1px solid #F59E0B; }
  .b-red { background: var(--red-bg); color: var(--red); border: 1px solid #EF4444; }
  .b-slate { background: var(--slate-bg); color: #1E293B; border: 1px solid #94A3B8; }
  .inbox-zero {
    padding: 18px;
    border-radius: 8px;
    background: var(--green-bg);
    border: 1px solid #22C55E;
    color: var(--green);
    font-weight: 700;
    font-size: 16px;
  }
  .info-strip {
    margin-top: 12px;
    padding: 12px 16px;
    border-radius: 8px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    font-size: 14.5px;
    color: var(--ink);
  }
  .error-box {
    padding: 14px 16px;
    border-radius: 8px;
    background: var(--red-bg);
    border: 1px solid #EF4444;
    color: var(--red);
    font-weight: 700;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }
  th, td {
    text-align: left;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }
  th {
    background: #F8F6EE;
    font-weight: 700;
    color: var(--ink);
    font-size: 14px;
  }
  tr:last-child td { border-bottom: none; }
  code {
    font-family: Consolas, "Cascadia Mono", monospace;
    font-size: 13.5px;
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
    font-size: 15px;
    margin: 4px 0;
  }
  @media (max-width: 1024px) {
    .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .two-col { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .topbar { padding: 14px 16px; }
    .container { padding: 16px; }
    .kpi-grid { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div>
      <h1>Needs You 單一決策清單 ＆ 斷捨離巡檢</h1>
      <div class="topbar-meta">掃描時間：__GENERATED_AT__ ｜ 倉庫：<code>__REPO_PATH__</code> ｜ 模式：__SCAN_MODE__</div>
    </div>
    <a class="btn-open" href="__DASHBOARD_URL__" target="_blank" rel="noopener">開啟 Scrum 看板（一頁清零）</a>
  </div>
</header>

<main class="container">
  <section class="kpi-grid" aria-label="關鍵指標">
    <div class="kpi-card">
      <div class="kpi-label">待審核（review）</div>
      <div class="kpi-value">__CNT_REVIEW__</div>
      <div class="kpi-sub">等待 Frank 驗收通過</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">待拍板（blocked）</div>
      <div class="kpi-value">__CNT_BLOCKED__</div>
      <div class="kpi-sub">需要做決定才可續行</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">可安全清理 Worktree</div>
      <div class="kpi-value">__CNT_WT_SAFE__</div>
      <div class="kpi-sub">已合併 origin/master 且乾淨</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">需人工確認 Worktree</div>
      <div class="kpi-value">__CNT_WT_CHECK__</div>
      <div class="kpi-sub">未合併或仍有未提交變更</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">雜檔 ／ 大檔（&gt;__LARGE_KB__KB）</div>
      <div class="kpi-value">__CNT_FILES__</div>
      <div class="kpi-sub">僅盤點不主動刪檔</div>
    </div>
  </section>

  <section class="section-card">
    <div class="section-head">
      <h2>1. Needs You 待決策清單（__SPRINT_LABEL__）</h2>
      <span class="badge __NEEDS_BADGE_CLS__">__NEEDS_BADGE_TEXT__</span>
    </div>
    <div class="section-body">
      __NEEDS_BODY__
    </div>
  </section>

  <section class="section-card">
    <div class="section-head">
      <h2>2. Git Worktree 斷捨離盤點（基準：origin/master）</h2>
      <span class="badge b-slate">總計 __WT_TOTAL__ 個附屬 Worktree</span>
    </div>
    <div class="section-body">
      __WORKTREE_BODY__
    </div>
  </section>

  <div class="two-col">
    <section class="section-card">
      <div class="section-head">
        <h2>3. 根目錄與暫存雜檔</h2>
        <span class="badge b-slate">__JUNK_COUNT__ 筆</span>
      </div>
      <div class="section-body">
        __JUNK_BODY__
      </div>
    </section>

    <section class="section-card">
      <div class="section-head">
        <h2>4. 肥大檔案（&gt;__LARGE_KB__KB .md / .log）</h2>
        <span class="badge b-slate">__LARGE_COUNT__ 筆</span>
      </div>
      <div class="section-body">
        __LARGE_BODY__
      </div>
    </section>
  </div>

  <section class="section-card">
    <div class="section-head">
      <h2>5. 長期未異動腳本盤點（超過 __STALE_DAYS__ 天未更新）</h2>
      <span class="badge b-slate">__STALE_COUNT__ 筆</span>
    </div>
    <div class="section-body">
      __STALE_BODY__
    </div>
  </section>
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

        dirty_count = 0
        if exists:
            rc_st, out_st, _ = _run_git(["status", "--porcelain"], wt_path)
            if rc_st == 0 and out_st:
                dirty_count = len([ln for ln in out_st.splitlines() if ln.strip()])

        merged = False
        ahead = 0
        if head:
            rc_mb, _, _ = _run_git(["merge-base", "--is-ancestor", head, "origin/master"], repo)
            merged = rc_mb == 0
            if not merged:
                rc_cnt, out_cnt, _ = _run_git(["rev-list", "--count", f"origin/master..{head}"], repo)
                if rc_cnt == 0 and out_cnt.isdigit():
                    ahead = int(out_cnt)

        safe_to_remove = exists and merged and dirty_count == 0 and not is_cwd
        reasons: list[str] = []
        if not exists:
            reasons.append("資料夾不存在（可考慮 git worktree prune）")
        if merged:
            reasons.append("已合併至 origin/master")
        else:
            reasons.append(f"未合併（領先 origin/master +{ahead} commits）")
        if dirty_count > 0:
            reasons.append(f"有 {dirty_count} 筆未提交／未追蹤變更")
        else:
            reasons.append("工作目錄乾淨")
        if is_cwd:
            reasons.append("目前執行目錄（跳過）")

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
                "dirtyCount": dirty_count,
                "safeToRemove": safe_to_remove,
                "pruned": pruned,
                "pruneError": prune_error,
                "reason": "；".join(reasons),
            }
        )
    return results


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
                        "note": "Windows 保留字雜檔" if lower == "nul" else "暫存／備份檔",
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
                        }
                    )

    large_files.sort(key=lambda x: x["sizeKb"], reverse=True)
    stale_scripts.sort(key=lambda x: x["daysAgo"], reverse=True)
    return {
        "junk": junk_files,
        "large": large_files,
        "staleScripts": stale_scripts,
    }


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
            f"<li><code>{html.escape(t['id'])}</code> {html.escape(t['title'])}（{html.escape(t['agent'])}）</li>"
            for t in in_prog
        )
        in_prog_html = f'<div class="info-strip"><strong>目前進行中（{len(in_prog)} 筆，供掌握進度）：</strong><ul style="margin:6px 0 0 18px;padding:0;">{lis}</ul></div>'

    if not items:
        return (
            "b-green",
            "Inbox Zero",
            '<div class="inbox-zero">目前沒有任何待審核（review）或待拍板（blocked）項目，清單已清零。</div>'
            + in_prog_html,
        )

    rows = []
    for t in items:
        st = t["status"]
        st_badge = '<span class="badge b-red">待拍板 blocked</span>' if st == "blocked" else '<span class="badge b-amber">待審核 review</span>'
        rows.append(
            "<tr>"
            f"<td><code>{html.escape(t['id'])}</code></td>"
            f"<td>{st_badge}</td>"
            f"<td><span class=\"badge b-slate\">{html.escape(t['priority'])}</span></td>"
            f"<td>{html.escape(t['site'])}</td>"
            f"<td>{html.escape(t['agent'])}</td>"
            f"<td><strong>{html.escape(t['title'])}</strong></td>"
            f"<td>{html.escape(t['updatedAt'])}</td>"
            "</tr>"
        )
    table = (
        "<table><thead><tr>"
        "<th>編號</th><th>狀態</th><th>優先</th><th>站點</th><th>負責</th><th>任務內容</th><th>更新時間</th>"
        "</tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table>"
        + in_prog_html
    )
    return "b-amber", f"共 {len(items)} 筆待處理", table


def _render_worktrees_html(wts: list[dict[str, Any]]) -> str:
    if not wts:
        return '<p class="muted-empty">目前沒有附屬 worktree，工作區十分乾淨。</p>'
    rows = []
    for w in wts:
        if w["pruned"]:
            badge = '<span class="badge b-green">已自動清除</span>'
            cmd_txt = "已於本次執行移除"
        elif w["safeToRemove"]:
            badge = '<span class="badge b-green">可安全移除</span>'
            cmd_txt = f'<code>git worktree remove "{html.escape(w["path"])}"</code>'
        else:
            badge = '<span class="badge b-amber">需人工確認</span>'
            cmd_txt = "保留（先確認未合併進度或本地修改）"
        rows.append(
            "<tr>"
            f"<td>{badge}</td>"
            f"<td><code>{html.escape(w['branch'])}</code><br><small>{html.escape(w['head'])}</small></td>"
            f"<td><code>{html.escape(w['path'])}</code></td>"
            f"<td>{html.escape(w['reason'])}</td>"
            f"<td>{cmd_txt}</td>"
            "</tr>"
        )
    return (
        "<table><thead><tr>"
        "<th>判定</th><th>分支 / Commit</th><th>路徑</th><th>狀態理由</th><th>建議處置</th>"
        "</tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table>"
    )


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

    junk_body = _render_simple_table(
        files["junk"],
        "未發現根目錄雜檔或暫存檔。",
        [("path", "相對路徑"), ("sizeKb", "大小 (KB)"), ("note", "類型")],
    )
    large_body = _render_simple_table(
        files["large"],
        f"無超過 {large_kb}KB 的 .md / .log 檔案。",
        [("path", "相對路徑"), ("sizeKb", "大小 (KB)")],
    )
    stale_body = _render_simple_table(
        files["staleScripts"],
        f"無超過 {stale_days} 天未異動的根目錄或 scripts/ 腳本。",
        [("path", "腳本路徑"), ("lastDate", "最後異動"), ("daysAgo", "距今天數")],
    )

    replacements = {
        "__GENERATED_AT__": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "__REPO_PATH__": html.escape(str(repo)),
        "__SCAN_MODE__": "自動清理已合併乾淨 worktree" if pruned_mode else "100% 唯讀安全盤點",
        "__DASHBOARD_URL__": html.escape(dashboard_url, quote=True),
        "__CNT_REVIEW__": str(len(needs["review"])),
        "__CNT_BLOCKED__": str(len(needs["blocked"])),
        "__CNT_WT_SAFE__": str(wt_safe),
        "__CNT_WT_CHECK__": str(wt_check),
        "__LARGE_KB__": str(large_kb),
        "__STALE_DAYS__": str(stale_days),
        "__CNT_FILES__": str(len(files["junk"]) + len(files["large"])),
        "__SPRINT_LABEL__": html.escape(needs["sprint"] or "雲端看板"),
        "__NEEDS_BADGE_CLS__": needs_cls,
        "__NEEDS_BADGE_TEXT__": html.escape(needs_txt),
        "__NEEDS_BODY__": needs_body,
        "__WT_TOTAL__": str(len(worktrees)),
        "__WORKTREE_BODY__": _render_worktrees_html(worktrees),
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
    print("=== Needs You 單一決策清單 ===")
    if needs["error"]:
        print(f"[WARN] 無法連線看板：{needs['error']}")
    else:
        print(f"Sprint: {needs['sprint']} | review: {len(needs['review'])} 筆 | blocked: {len(needs['blocked'])} 筆 | in_progress: {len(needs['in_progress'])} 筆")
        for t in needs["blocked"] + needs["review"]:
            print(f"  - [{t['status']}] {t['id']} ({t['priority']}/{t['site']}/{t['agent']}) {t['title']}")
        if not needs["blocked"] and not needs["review"]:
            print("  - Inbox Zero：目前無待審核或待拍板任務。")

    print("\n=== 斷捨離盤點（基準：origin/master） ===")
    safe_wts = [w for w in worktrees if w["safeToRemove"]]
    check_wts = [w for w in worktrees if not w["safeToRemove"]]
    print(f"附屬 Worktree：共 {len(worktrees)} 個（可安全移除 {len(safe_wts)} / 需人工確認 {len(check_wts)}）")
    for w in worktrees:
        tag = "已清除" if w["pruned"] else ("可安全移除" if w["safeToRemove"] else "需人工確認")
        print(f"  - [{tag}] {w['branch']} -> {w['path']} ({w['reason']})")

    print(f"雜檔／暫存檔：{len(files['junk'])} 筆")
    for j in files["junk"]:
        print(f"  - {j['path']} ({j['sizeKb']} KB, {j['note']})")

    print(f"肥大 .md/.log（>{large_kb}KB）：{len(files['large'])} 筆")
    for lf in files["large"][:15]:
        print(f"  - {lf['path']} ({lf['sizeKb']} KB)")

    print(f"長期未異動腳本（>{stale_days} 天）：{len(files['staleScripts'])} 筆")
    for sc in files["staleScripts"][:15]:
        print(f"  - {sc['path']}（最後異動 {sc['lastDate']}，距今 {sc['daysAgo']} 天）")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="彙整看板 Needs You 決策清單並進行唯讀 repo 斷捨離盤點"
    )
    parser.add_argument("--api-url", default=DEFAULT_API_URL, help="雲端看板 /api/state 網址")
    parser.add_argument("--dashboard-url", default=DEFAULT_DASHBOARD_URL, help="Scrum 看板網址")
    parser.add_argument("--repo", default="", help="Git 主倉庫路徑（預設自動偵測）")
    parser.add_argument("--html-out", default="", help="選配：輸出極簡 HTML 報表路徑")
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
