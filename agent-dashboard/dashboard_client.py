#!/usr/bin/env python3
"""Zero-dependency multi-member / multi-device Scrum dashboard client (stdlib only).

Works identically from Windows/macOS/Linux PC or NB inside Antigravity, Claude Code,
GitHub Copilot, or plain terminal sessions.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.sax.saxutils as xml_utils
from pathlib import Path
from typing import Any, Optional

DEFAULT_ENV_PATHS = [
    Path.cwd() / ".agent-dashboard.env",
    Path.home() / ".gemini" / "agent-dashboard.env",
]


def _default_device_id() -> str:
    raw = socket.gethostname().strip().lower()
    clean = re.sub(r"[^a-z0-9._-]", "-", raw).strip("-")
    return (clean or "dev-machine")[:48]


def _load_env_map(env_path: Optional[Path] = None) -> dict[str, str]:
    vals: dict[str, str] = {}
    candidates = [env_path] if env_path else DEFAULT_ENV_PATHS
    for p in candidates:
        if not p or not p.exists():
            continue
        for line in p.read_text(encoding="utf-8").splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            vals.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    for k in (
        "AGENT_DASHBOARD_REMOTE_URL",
        "AGENT_DASHBOARD_MEMBER_TOKEN",
        "AGENT_DASHBOARD_WRITE_TOKEN",
        "AGENT_DASHBOARD_MEMBER_ID",
        "AGENT_DASHBOARD_DEVICE_ID",
        "AGENT_DASHBOARD_DEVICE_LABEL",
        "AGENT_DASHBOARD_CLIENT_TYPE",
    ):
        ev = os.environ.get(k, "").strip()
        if ev:
            vals[k] = ev
    return vals


def _api(
    base_url: str,
    token: str,
    method: str,
    path: str,
    body: Optional[dict[str, Any]] = None,
) -> Any:
    if not base_url:
        raise RuntimeError("未設定看板網址，請先執行 init 或設定 AGENT_DASHBOARD_REMOTE_URL")
    headers = {"Accept": "application/json"}
    if token:
        headers["X-Dashboard-Token"] = token
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url.rstrip('/')}{path}",
        data=data,
        method=method,
        headers=headers,
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {exc.code} {method} {path}: {detail}") from exc


def _toast(title: str, message: str) -> None:
    if os.name != "nt":
        return
    t = xml_utils.escape(title[:100])
    m = xml_utils.escape(message[:200])
    app_id = r"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe"
    ps = (
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; "
        f"$xml = New-Object Windows.Data.Xml.Dom.XmlDocument; "
        f"$xml.LoadXml('<toast><visual><binding template=\"ToastText02\"><text id=\"1\">{t}</text><text id=\"2\">{m}</text></binding></visual></toast>'); "
        f"$toast = [Windows.UI.Notifications.ToastNotification]::new($xml); "
        f"[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{app_id}').Show($toast)"
    )
    try:
        subprocess.Popen(
            ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        pass


def _out(obj: Any) -> None:
    print(json.dumps(obj, ensure_ascii=False, indent=2))


def main(argv: Optional[list[str]] = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Scrum 多人多裝置工作看板客戶端（零相依）")
    parser.add_argument("--env", default=None, help="指定 .env 檔路徑")
    parser.add_argument("--url", default=None, help="覆寫看板網址")
    parser.add_argument("--token", default=None, help="覆寫成員或管理金鑰")
    parser.add_argument("--member", default=None, help="覆寫成員 ID（如 frank）")
    parser.add_argument("--device", default=None, help="覆寫裝置代號（如 frank-nb）")
    parser.add_argument("--client", default=None, help="AI Client（antigravity / claude-code / github-copilot / cli）")

    sub = parser.add_subparsers(dest="cmd", required=True)

    p_init = sub.add_parser("init", help="寫入本機 PC／NB 連線設定檔")
    p_init.add_argument("--url", dest="init_url", required=True)
    p_init.add_argument("--member", dest="init_member", required=True)
    p_init.add_argument("--device", dest="init_device", required=True)
    p_init.add_argument("--token", dest="init_token", required=True)
    p_init.add_argument("--label", default="")
    p_init.add_argument("--client", dest="init_client", default="antigravity")
    p_init.add_argument("--out", default=str(Path.home() / ".gemini" / "agent-dashboard.env"))

    sub.add_parser("whoami", help="確認目前本機金鑰與看板連線身份")

    p_reg = sub.add_parser("register", help="將本機 PC／NB 報到並更新線上心跳")
    p_reg.add_argument("--label", default=None)
    p_reg.add_argument("--workspace", default=str(Path.cwd()))

    p_q = sub.add_parser("queue", help="查詢屬於我的待辦與跨機接手工單")
    p_q.add_argument("--no-unassigned", action="store_true", help="只看明確指派給我的單，不含未指派公池")
    p_q.add_argument("--no-handoff", action="store_true", help="不含自己他機進行中工單")
    p_q.add_argument("--all", action="store_true", help="查詢全體排隊佇列（不分成員）")

    p_claim = sub.add_parser("claim", help="在本機領取工作並鎖定租約")
    p_claim.add_argument("--id", required=True)
    p_claim.add_argument("--lease", type=int, default=30)
    p_claim.add_argument("--takeover", action="store_true", help="若同一人另一台裝置做到一半，強制接手鎖定")
    p_claim.add_argument("--note", default=None)

    p_hb = sub.add_parser("heartbeat", help="延長進行中工單鎖定租約與更新裝置心跳")
    p_hb.add_argument("--id", required=True)
    p_hb.add_argument("--lease", type=int, default=30)
    p_hb.add_argument("--note", default=None)

    p_rel = sub.add_parser("release", help="換機交接釋放工作，讓 PC／NB 無縫接續")
    p_rel.add_argument("--id", required=True)
    p_rel.add_argument("--note", default="", help="寫給下一台電腦的交接進度與提醒")
    p_rel.add_argument("--branch", default=None)
    p_rel.add_argument("--status", default="todo", choices=["todo", "blocked"])

    p_done = sub.add_parser("done", help="回報工作完成並寫入結案備註")
    p_done.add_argument("--id", required=True)
    p_done.add_argument("--note", default="已完成並驗證")
    p_done.add_argument("--branch", default=None)
    p_done.add_argument("--agent-status", default="idle")
    p_done.add_argument("--agent-text", default=None)

    p_rep = sub.add_parser("report-save", help="上傳工單 Markdown 交付報告")
    p_rep.add_argument("--id", required=True)
    p_rep.add_argument("--file", required=True)

    p_watch = sub.add_parser("watch", help="被動巡檢我的新工作並跳提醒（絕不自動改程式碼）")
    p_watch.add_argument("--interval", type=int, default=60)
    p_watch.add_argument("--once", action="store_true")

    args = parser.parse_args(argv)

    if args.cmd == "init":
        out_path = Path(args.out).expanduser()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        lines = [
            "# Scrum 多人多裝置儀表板本機設定（切勿提交至 Git）",
            f"AGENT_DASHBOARD_REMOTE_URL={args.init_url.strip().rstrip('/')}",
            f"AGENT_DASHBOARD_MEMBER_TOKEN={args.init_token.strip()}",
            f"AGENT_DASHBOARD_MEMBER_ID={args.init_member.strip().lower()}",
            f"AGENT_DASHBOARD_DEVICE_ID={args.init_device.strip()}",
            f"AGENT_DASHBOARD_DEVICE_LABEL={(args.label or args.init_device).strip()}",
            f"AGENT_DASHBOARD_CLIENT_TYPE={args.init_client.strip().lower()}",
        ]
        out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        _out({
            "saved": str(out_path),
            "url": args.init_url.strip().rstrip("/"),
            "memberId": args.init_member.strip().lower(),
            "deviceId": args.init_device.strip(),
            "clientType": args.init_client.strip().lower(),
        })
        return 0

    cfg = _load_env_map(Path(args.env).expanduser() if args.env else None)
    base_url = (args.url or cfg.get("AGENT_DASHBOARD_REMOTE_URL", "")).strip().rstrip("/")
    token = (
        args.token
        or cfg.get("AGENT_DASHBOARD_MEMBER_TOKEN", "")
        or cfg.get("AGENT_DASHBOARD_WRITE_TOKEN", "")
    ).strip()
    member_id = (args.member or cfg.get("AGENT_DASHBOARD_MEMBER_ID", "") or "frank").strip().lower()
    device_id = (args.device or cfg.get("AGENT_DASHBOARD_DEVICE_ID", "") or _default_device_id()).strip()
    device_label = (cfg.get("AGENT_DASHBOARD_DEVICE_LABEL", "") or device_id).strip()
    client_type = (args.client or cfg.get("AGENT_DASHBOARD_CLIENT_TYPE", "") or "antigravity").strip().lower()

    if args.cmd == "whoami":
        st = _api(base_url, token, "GET", "/api/auth/status")
        st["configuredMemberId"] = member_id
        st["configuredDeviceId"] = device_id
        st["configuredClientType"] = client_type
        st["remoteUrl"] = base_url
        _out(st)
        return 0

    if args.cmd == "register":
        res = _api(base_url, token, "POST", "/api/devices/register", {
            "deviceId": device_id,
            "memberId": member_id,
            "label": (args.label or device_label).strip(),
            "clientType": client_type,
            "osName": f"{platform.system()} {platform.release()}",
            "hostname": socket.gethostname(),
            "workspace": args.workspace,
        })
        _out(res)
        return 0

    if args.cmd == "queue":
        if args.all:
            res = _api(base_url, token, "GET", "/api/dispatch/queue")
        else:
            qs = urllib.parse.urlencode({
                "assignee": member_id,
                "include_unassigned": "false" if args.no_unassigned else "true",
                "include_handoff": "false" if args.no_handoff else "true",
                "device_id": device_id,
            })
            res = _api(base_url, token, "GET", f"/api/dispatch/queue?{qs}")
        _out(res)
        return 0

    if args.cmd == "claim":
        res = _api(base_url, token, "POST", f"/api/tasks/{urllib.parse.quote(args.id)}/claim", {
            "memberId": member_id,
            "deviceId": device_id,
            "clientType": client_type,
            "leaseMinutes": args.lease,
            "takeover": args.takeover,
            "note": args.note,
            "notify": False,
        })
        _out(res)
        return 0 if res.get("claimed") else 2

    if args.cmd == "heartbeat":
        res = _api(base_url, token, "POST", f"/api/tasks/{urllib.parse.quote(args.id)}/heartbeat", {
            "memberId": member_id,
            "deviceId": device_id,
            "leaseMinutes": args.lease,
            "note": args.note,
        })
        _out(res)
        return 0

    if args.cmd == "release":
        res = _api(base_url, token, "POST", f"/api/tasks/{urllib.parse.quote(args.id)}/release", {
            "memberId": member_id,
            "deviceId": device_id,
            "handoffNote": args.note,
            "branch": args.branch,
            "targetStatus": args.status,
            "notify": False,
        })
        _out(res)
        return 0

    if args.cmd == "done":
        body: dict[str, Any] = {
            "status": "done",
            "note": f"[{device_id}] {args.note}",
            "agentStatus": args.agent_status,
            "notify": False,
        }
        if args.branch:
            body["branch"] = args.branch
        if args.agent_text:
            body["agentText"] = args.agent_text
        res = _api(base_url, token, "PATCH", f"/api/tasks/{urllib.parse.quote(args.id)}", body)
        _out(res)
        return 0

    if args.cmd == "report-save":
        md = Path(args.file).read_text(encoding="utf-8")
        res = _api(base_url, token, "PUT", f"/api/tasks/{urllib.parse.quote(args.id)}/report", {"markdown": md})
        _out(res)
        return 0

    if args.cmd == "watch":
        seen_ids: set[str] = set()
        interval = max(15, args.interval)
        while True:
            try:
                qs = urllib.parse.urlencode({
                    "assignee": member_id,
                    "include_unassigned": "true",
                    "include_handoff": "true",
                    "device_id": device_id,
                })
                res = _api(base_url, token, "GET", f"/api/dispatch/queue?{qs}")
                tasks = res.get("tasks", [])
                fresh = [t for t in tasks if t["id"] not in seen_ids]
                for t in fresh:
                    seen_ids.add(t["id"])
                    line = f"[{t['id']}] ({t.get('queueReason', '')}) {t['title']}"
                    print("新通知:", line, flush=True)
                    _toast(f"看板有待處理工作 {t['id']}", t["title"])
                if args.once:
                    _out({"memberId": member_id, "deviceId": device_id, "count": len(tasks), "tasks": tasks})
                    return 0
            except Exception as exc:
                print(f"巡檢失敗：{exc}", file=sys.stderr, flush=True)
                if args.once:
                    return 1
            time.sleep(interval)

    return 1


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
