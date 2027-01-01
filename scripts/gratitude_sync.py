#!/usr/bin/env python3
"""Dual-write & backup sync tool for Frank's private gratitude journal.

Bridges:
  1) Private kb-web domain (`gratitude_journal` on https://kb.43-133-44-216.sslip.io)
  2) Private GitHub repository (`frank000210/gratitude-journal`)

Zero hardcoded secrets:
  - Reads `KB_API_TOKEN` & `KB_WEB_URL` from process env or Windows HKCU\\Environment
    (same pattern as kb-web MCP server; never prints or logs tokens).
  - GitHub push/pull relies on the existing local git credential helper.

Modes:
  --import-from-repo <path>
      Idempotently import YYYY-MM-DD.md entries from the private repo into kb-web.
  --add-entry --date YYYY-MM-DD --title "..." --file <md> [--repo <path>]
      Dual-write a new entry into BOTH private kb-web and private GitHub repo
      (appends cleanly if same date already exists; updates README.md; git commit & push).
  --backup-all [--repo <path>] [--dry-run]
      Fetch all gratitude_journal entries from kb-web, reconcile against the private
      GitHub repo, commit/push any missing items, and save a local timestamped manifest.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

DEFAULT_KB_URL = "https://kb.43-133-44-216.sslip.io"
DEFAULT_DOMAIN = "gratitude_journal"
DEFAULT_REPO_PATH = Path(
    r"C:\Users\frank\.gemini\antigravity\scratch\2026-year-in-review-video\sources\gratitude-journal"
)
DEFAULT_MANIFEST_DIR = Path(
    r"C:\Users\frank\.gemini\antigravity\scratch\gratitude-sync\manifests"
)
DATE_FILE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}\.md$")
DATE_STR_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HTTP_TIMEOUT = 90


def _read_windows_user_env(name: str) -> str:
    if sys.platform != "win32":
        return ""
    try:
        import winreg  # type: ignore

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as key:
            val, _ = winreg.QueryValueEx(key, name)
            return str(val).strip() if val else ""
    except OSError:
        return ""


def _read_dotenv_key(env_path: Path, name: str) -> str:
    if not env_path.is_file():
        return ""
    for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        k, v = stripped.split("=", 1)
        if k.strip() == name:
            return v.strip().strip('"').strip("'")
    return ""


def resolve_setting(name: str, default: str = "") -> str:
    """Resolve config without hardcoding secrets: HKCU -> env -> ~/.gemini/kb-web.env."""
    for candidate in (
        _read_windows_user_env(name),
        os.environ.get(name, "").strip(),
        _read_dotenv_key(Path.home() / ".gemini" / "kb-web.env", name),
    ):
        if candidate:
            return candidate
    return default


def get_kb_url(override: str | None = None) -> str:
    url = (override or resolve_setting("KB_WEB_URL", DEFAULT_KB_URL)).rstrip("/")
    return url


def get_auth_headers() -> dict[str, str]:
    token = resolve_setting("KB_API_TOKEN")
    if not token:
        raise RuntimeError(
            "KB_API_TOKEN is not configured in environment, Windows User env, or ~/.gemini/kb-web.env."
        )
    return {"Authorization": f"Bearer {token}"}


def normalize_md(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n").strip()


def content_sha256(text: str) -> str:
    return hashlib.sha256(normalize_md(text).encode("utf-8")).hexdigest()


def fetch_remote_docs(kb_url: str, domain: str) -> list[dict[str, Any]]:
    resp = requests.get(
        f"{kb_url}/api/notebooks/{domain}",
        params={"include_content": "true"},
        headers=get_auth_headers(),
        timeout=HTTP_TIMEOUT,
    )
    if resp.status_code == 401:
        raise RuntimeError("kb-web returned 401 Unauthorized — check KB_API_TOKEN.")
    resp.raise_for_status()
    payload = resp.json()
    return list(payload.get("docs") or [])


def upload_md_to_kb(kb_url: str, domain: str, filename: str, content: str) -> dict[str, Any]:
    encoded = normalize_md(content).encode("utf-8") + b"\n"
    resp = requests.post(
        f"{kb_url}/api/import/file",
        headers=get_auth_headers(),
        files={"file": (filename, encoded, "text/markdown")},
        data={"domain": domain},
        timeout=HTTP_TIMEOUT,
    )
    if resp.status_code == 401:
        raise RuntimeError("kb-web returned 401 Unauthorized on import — check KB_API_TOKEN.")
    resp.raise_for_status()
    return resp.json()


def _extract_heading_title(md_text: str, fallback: str) -> str:
    for line in normalize_md(md_text).splitlines():
        m = re.match(r"^###\s+(.+)$", line.strip())
        if m:
            # Strip leading emoji/spaces cleanly
            cleaned = re.sub(r"^[^\w\u4e00-\u9fff]+", "", m.group(1)).strip()
            return cleaned or m.group(1).strip()
    return fallback


def _extract_verse_ref(md_text: str) -> str:
    lines = normalize_md(md_text).splitlines()
    for line in reversed(lines):
        m = re.search(r"—\s*([^_]+)_?\s*$", line.strip())
        if m:
            return m.group(1).strip()
    return "—"


def _build_new_day_markdown(date_str: str, title: str, body: str, verse: str = "") -> str:
    clean_body = normalize_md(body)
    footer = (
        f"_{verse}_"
        if verse
        else "_「凡事謝恩；因為這是神在基督耶穌裡向你們所定的旨意。」— 帖撒羅尼迦前書 5:18_"
    )
    return (
        "# 感恩日記\n\n"
        "> 記錄生命中的每個感謝時刻\n\n"
        "---\n\n"
        f"## {date_str}\n\n"
        f"### {title}\n\n"
        f"{clean_body}\n\n"
        "---\n\n"
        f"{footer}\n"
    )


def _append_entry_to_day_markdown(existing: str, title: str, body: str) -> tuple[str, bool]:
    """Append a new section to an existing same-day markdown without overwriting."""
    norm_existing = normalize_md(existing)
    clean_body = normalize_md(body)
    section = f"### {title}\n\n{clean_body}"

    # Idempotency guard: skip if exact body already exists in same-day file
    if clean_body and clean_body in norm_existing:
        return norm_existing + "\n", False

    # Insert before trailing '---\n\n_..._' quote footer if present
    footer_match = re.search(r"\n---\n+\s*_.*_\s*$", norm_existing, re.DOTALL)
    if footer_match:
        head = norm_existing[: footer_match.start()].rstrip()
        tail = norm_existing[footer_match.start() :].lstrip("\n")
        return f"{head}\n\n{section}\n\n{tail}\n", True
    return f"{norm_existing}\n\n{section}\n", True


def _update_readme_index(repo_dir: Path, date_str: str, title: str, verse: str = "—") -> bool:
    readme_path = repo_dir / "README.md"
    if not readme_path.is_file():
        return False
    original = normalize_md(readme_path.read_text(encoding="utf-8"))
    lines = original.splitlines()
    date_link = f"[{date_str}](./{date_str}.md)"

    # If row for date already exists, append title if not present
    for idx, line in enumerate(lines):
        if date_link in line and line.strip().startswith("|"):
            if title in line:
                return False
            parts = [p.strip() for p in line.strip().strip("|").split("|")]
            if len(parts) >= 3:
                parts[1] = f"{parts[1]} / {title}"
                lines[idx] = f"| {parts[0]} | {parts[1]} | {parts[2]} |"
                readme_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
                return True
            return False

    # Otherwise insert chronologically inside the ## 目錄 table
    new_row = f"| {date_link} | {title} | {verse or '—'} |"
    table_start = -1
    table_end = -1
    for idx, line in enumerate(lines):
        if line.strip().startswith("| 日期 |"):
            table_start = idx + 2  # skip header + separator
            continue
        if table_start >= 0:
            if line.strip().startswith("|"):
                table_end = idx
            else:
                break

    if table_start < 0:
        return False
    if table_end < table_start:
        insert_at = table_start
    else:
        insert_at = table_end + 1
        for idx in range(table_start, table_end + 1):
            m = re.search(r"\[(\d{4}-\d{2}-\d{2})\]", lines[idx])
            if m and m.group(1) > date_str:
                insert_at = idx
                break

    lines.insert(insert_at, new_row)
    readme_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return True


def _run_git(repo_dir: Path, args: list[str], *, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", "-C", str(repo_dir), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=check,
    )


def _git_commit_and_push(repo_dir: Path, files: list[str], message: str, *, push: bool = True) -> dict[str, Any]:
    _run_git(repo_dir, ["add", "--", *files])
    diff_check = _run_git(repo_dir, ["diff", "--cached", "--quiet"], check=False)
    if diff_check.returncode == 0:
        return {"committed": False, "pushed": False, "note": "No git changes to commit."}
    _run_git(repo_dir, ["commit", "-m", message])
    sha = _run_git(repo_dir, ["rev-parse", "--short", "HEAD"]).stdout.strip()
    pushed = False
    if push:
        _run_git(repo_dir, ["push", "origin", "HEAD"])
        pushed = True
    return {"committed": True, "commit": sha, "pushed": pushed}


def cmd_import_from_repo(
    repo_dir: Path,
    kb_url: str,
    domain: str,
    *,
    dry_run: bool = False,
) -> dict[str, Any]:
    if not repo_dir.is_dir():
        raise FileNotFoundError(f"Repository directory not found: {repo_dir}")

    local_files = sorted(
        p for p in repo_dir.iterdir() if p.is_file() and DATE_FILE_RE.match(p.name)
    )
    remote_docs = fetch_remote_docs(kb_url, domain)
    remote_by_title = {str(d.get("title") or ""): d for d in remote_docs}

    imported: list[str] = []
    skipped: list[str] = []
    for md_path in local_files:
        title = md_path.stem
        local_text = md_path.read_text(encoding="utf-8")
        existing = remote_by_title.get(title)
        if existing and content_sha256(existing.get("content") or "") == content_sha256(local_text):
            skipped.append(md_path.name)
            continue
        if dry_run:
            imported.append(md_path.name)
            continue
        upload_md_to_kb(kb_url, domain, md_path.name, local_text)
        imported.append(md_path.name)

    return {
        "mode": "import-from-repo",
        "dry_run": dry_run,
        "repo": str(repo_dir),
        "domain": domain,
        "local_files_found": len(local_files),
        "imported_count": len(imported),
        "skipped_unchanged_count": len(skipped),
        "imported": imported,
        "skipped_unchanged": skipped,
    }


def cmd_add_entry(
    repo_dir: Path,
    kb_url: str,
    domain: str,
    date_str: str,
    title: str,
    body: str,
    *,
    verse: str = "",
    push: bool = True,
    dry_run: bool = False,
) -> dict[str, Any]:
    if not DATE_STR_RE.match(date_str):
        raise ValueError(f"Invalid --date '{date_str}'; expected YYYY-MM-DD.")
    if not title.strip():
        raise ValueError("--title must not be empty.")
    if not body.strip():
        raise ValueError("Entry content must not be empty.")
    if not repo_dir.is_dir():
        raise FileNotFoundError(f"Repository directory not found: {repo_dir}")

    day_file = repo_dir / f"{date_str}.md"
    existed = day_file.is_file()
    if existed:
        existing_text = day_file.read_text(encoding="utf-8")
        final_md, changed = _append_entry_to_day_markdown(existing_text, title.strip(), body)
        action = "appended" if changed else "unchanged_duplicate"
    else:
        final_md = _build_new_day_markdown(date_str, title.strip(), body, verse=verse)
        changed = True
        action = "created"

    if dry_run:
        return {
            "mode": "add-entry",
            "dry_run": True,
            "date": date_str,
            "title": title.strip(),
            "file_action": action,
            "target_file": str(day_file),
            "domain": domain,
        }

    # 1) Write private kb-web first (authenticated private domain)
    kb_result = upload_md_to_kb(kb_url, domain, f"{date_str}.md", final_md)

    # 2) Write private GitHub repo (non-destructive append if same day)
    touched_files = [day_file.name]
    if changed:
        day_file.write_text(final_md, encoding="utf-8")
    readme_updated = _update_readme_index(
        repo_dir,
        date_str,
        title.strip(),
        verse=_extract_verse_ref(final_md) if not verse else verse,
    )
    if readme_updated:
        touched_files.append("README.md")

    git_result = _git_commit_and_push(
        repo_dir,
        touched_files,
        f"chore(gratitude): add {date_str} {title.strip()}",
        push=push,
    )

    return {
        "mode": "add-entry",
        "dry_run": False,
        "date": date_str,
        "title": title.strip(),
        "file_action": action,
        "kb_imported": kb_result.get("imported", 0),
        "kb_doc_ids": kb_result.get("doc_ids", []),
        "readme_updated": readme_updated,
        "git": git_result,
    }


def cmd_backup_all(
    repo_dir: Path,
    kb_url: str,
    domain: str,
    manifest_dir: Path,
    *,
    push: bool = True,
    dry_run: bool = False,
) -> dict[str, Any]:
    if not repo_dir.is_dir():
        raise FileNotFoundError(f"Repository directory not found: {repo_dir}")

    remote_docs = fetch_remote_docs(kb_url, domain)
    local_map = {
        p.stem: p
        for p in repo_dir.iterdir()
        if p.is_file() and DATE_FILE_RE.match(p.name)
    }

    in_sync: list[str] = []
    written_to_repo: list[str] = []
    diff_in_repo: list[str] = []
    remote_titles: set[str] = set()
    touched_files: list[str] = []

    for doc in sorted(remote_docs, key=lambda d: str(d.get("title") or "")):
        title = str(doc.get("title") or "").strip()
        content = normalize_md(str(doc.get("content") or ""))
        if not title or not content:
            continue
        remote_titles.add(title)
        filename = f"{title}.md" if not title.endswith(".md") else title
        target = repo_dir / filename

        if target.is_file():
            local_text = target.read_text(encoding="utf-8")
            if content_sha256(local_text) == content_sha256(content):
                in_sync.append(filename)
                continue
            diff_in_repo.append(filename)
        else:
            diff_in_repo.append(filename)

        if not dry_run:
            target.write_text(content + "\n", encoding="utf-8")
            written_to_repo.append(filename)
            touched_files.append(filename)
            if DATE_STR_RE.match(title):
                heading = _extract_heading_title(content, title)
                verse = _extract_verse_ref(content)
                if _update_readme_index(repo_dir, title, heading, verse):
                    if "README.md" not in touched_files:
                        touched_files.append("README.md")

    local_only = sorted(f"{k}.md" for k in local_map.keys() if k not in remote_titles)

    git_result: dict[str, Any] = {"committed": False, "pushed": False}
    if not dry_run and touched_files:
        ts_label = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        git_result = _git_commit_and_push(
            repo_dir,
            touched_files,
            f"chore(gratitude): backup {len(written_to_repo)} entries from kb-web ({ts_label})",
            push=push,
        )

    manifest_path: str | None = None
    if not dry_run:
        manifest_dir.mkdir(parents=True, exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        out_path = manifest_dir / f"gratitude-backup-{ts}.json"
        manifest = {
            "timestamp_utc": ts,
            "domain": domain,
            "kb_doc_count": len(remote_docs),
            "repo_date_file_count": len(local_map),
            "in_sync": in_sync,
            "written_to_repo": written_to_repo,
            "local_only": local_only,
            "entries": [
                {
                    "title": d.get("title"),
                    "doc_id": d.get("doc_id"),
                    "updated_at": d.get("updated_at"),
                    "sha256": content_sha256(str(d.get("content") or "")),
                }
                for d in sorted(remote_docs, key=lambda x: str(x.get("title") or ""))
            ],
        }
        out_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        manifest_path = str(out_path)

    return {
        "mode": "backup-all",
        "dry_run": dry_run,
        "domain": domain,
        "kb_doc_count": len(remote_docs),
        "repo_date_file_count": len(local_map),
        "in_sync_count": len(in_sync),
        "needs_backup_count": len(diff_in_repo),
        "written_to_repo": written_to_repo,
        "pending_backup_files": diff_in_repo if dry_run else [],
        "local_only_not_in_kb": local_only,
        "synced_100_percent": len(diff_in_repo) == 0 and len(local_only) == 0 and len(remote_docs) > 0,
        "git": git_result,
        "manifest_path": manifest_path,
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Private gratitude journal dual-write & backup tool (kb-web <-> private GitHub)."
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--import-from-repo",
        metavar="REPO_PATH",
        help="Idempotently import YYYY-MM-DD.md files from local private repo into kb-web.",
    )
    mode.add_argument(
        "--add-entry",
        action="store_true",
        help="Dual-write a new gratitude journal entry to kb-web and private GitHub repo.",
    )
    mode.add_argument(
        "--backup-all",
        action="store_true",
        help="Pull all gratitude_journal entries from kb-web and back up to private GitHub repo.",
    )

    parser.add_argument("--date", help="Entry date YYYY-MM-DD (required for --add-entry).")
    parser.add_argument("--title", help="Entry title (required for --add-entry).")
    parser.add_argument("--file", dest="entry_file", help="Markdown file with entry body (--add-entry).")
    parser.add_argument("--text", help="Inline entry body text alternative to --file (--add-entry).")
    parser.add_argument("--verse", default="", help="Optional closing scripture quote (--add-entry).")
    parser.add_argument(
        "--repo",
        default=str(DEFAULT_REPO_PATH),
        help=f"Local clone path of frank000210/gratitude-journal (default: {DEFAULT_REPO_PATH}).",
    )
    parser.add_argument("--kb-url", default=None, help=f"Override kb-web base URL (default: {DEFAULT_KB_URL}).")
    parser.add_argument("--domain", default=DEFAULT_DOMAIN, help=f"Target kb-web domain (default: {DEFAULT_DOMAIN}).")
    parser.add_argument(
        "--manifest-dir",
        default=str(DEFAULT_MANIFEST_DIR),
        help=f"Local directory for timestamped backup manifests (default: {DEFAULT_MANIFEST_DIR}).",
    )
    parser.add_argument("--no-push", action="store_true", help="Commit locally without git push.")
    parser.add_argument("--dry-run", action="store_true", help="Preview actions without writing.")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    kb_url = get_kb_url(args.kb_url)

    try:
        if args.import_from_repo:
            result = cmd_import_from_repo(
                Path(args.import_from_repo),
                kb_url,
                args.domain,
                dry_run=args.dry_run,
            )
        elif args.add_entry:
            if not args.date or not args.title:
                parser.error("--add-entry requires --date and --title.")
            if args.entry_file:
                body = Path(args.entry_file).read_text(encoding="utf-8")
            elif args.text:
                body = args.text
            else:
                parser.error("--add-entry requires --file or --text.")
            result = cmd_add_entry(
                Path(args.repo),
                kb_url,
                args.domain,
                args.date,
                args.title,
                body,
                verse=args.verse,
                push=not args.no_push,
                dry_run=args.dry_run,
            )
        else:
            result = cmd_backup_all(
                Path(args.repo),
                kb_url,
                args.domain,
                Path(args.manifest_dir),
                push=not args.no_push,
                dry_run=args.dry_run,
            )
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False, indent=2), file=sys.stderr)
        return 1

    print(json.dumps({"ok": True, **result}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
