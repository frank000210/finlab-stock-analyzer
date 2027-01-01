from __future__ import annotations

import importlib.util
from pathlib import Path

SCRIPT_PATH = Path(__file__).resolve().parents[3] / "scripts" / "gratitude_sync.py"
spec = importlib.util.spec_from_file_location("gratitude_sync", SCRIPT_PATH)
gs = importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(gs)


def test_append_entry_preserves_existing_and_is_idempotent():
    base = (
        "# 感恩日記\n\n> 記錄生命中的每個感謝時刻\n\n---\n\n"
        "## 2026-06-02\n\n### 第一則\n\n今天很感恩。\n\n---\n\n"
        "_「經文」— 賽41:10_\n"
    )
    updated, changed = gs._append_entry_to_day_markdown(base, "第二則", "晚間再次感恩。")
    assert changed is True
    assert "### 第一則" in updated
    assert "### 第二則" in updated
    assert updated.index("### 第二則") < updated.index("_「經文」— 賽41:10_")

    # Second append of same content must be idempotent no-op
    again, changed2 = gs._append_entry_to_day_markdown(updated, "第二則", "晚間再次感恩。")
    assert changed2 is False
    assert again == updated


def test_update_readme_inserts_chronologically_and_merges_same_day(tmp_path: Path):
    readme = tmp_path / "README.md"
    readme.write_text(
        "# 感恩日記\n\n## 目錄\n\n"
        "| 日期 | 標題 | 經節 |\n"
        "|------|--------|------|\n"
        "| [2026-04-01](./2026-04-01.md) | 服事的榮耀 | 西1:12 |\n"
        "| [2026-06-02](./2026-06-02.md) | 神的度量與爭戰 | 賽41:10 |\n\n"
        "## 每日推送\n",
        encoding="utf-8",
    )
    assert gs._update_readme_index(tmp_path, "2026-05-01", "五月感謝", "詩23:1") is True
    text = readme.read_text(encoding="utf-8")
    assert text.index("2026-04-01") < text.index("2026-05-01") < text.index("2026-06-02")

    # Same-day second entry appends title without duplicating row
    assert gs._update_readme_index(tmp_path, "2026-05-01", "晚間補充", "—") is True
    text2 = readme.read_text(encoding="utf-8")
    assert "五月感謝 / 晚間補充" in text2
    assert text2.count("[2026-05-01]") == 1
