"""Tests for P1 kb-web private domain lock (kb_private_domains).

Verifies zero leakage across all read/search/ask/write endpoints when unauthenticated
in KB_WEB_PUBLIC=True mode, and full access with valid admin JWT or KB_API_TOKEN.
"""
from __future__ import annotations

import io
import os
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.api import auth as auth_module
from app.config import get_settings
from app.main import app
from knowledge_base.semantic_search import rebuild_semantic_index

client = TestClient(app)
CLI_AUTH = {"Authorization": f"Bearer {os.environ['KB_API_TOKEN']}"}


def _fake_llm_response(content: str = "Answer [1]."):
    resp = MagicMock()
    resp.status_code = 200
    resp.json.return_value = {"choices": [{"message": {"content": content}}]}
    return resp


def _mock_ask_settings(mock_get_settings, **overrides):
    settings = mock_get_settings.return_value
    settings.opencode_api_key = "fake-key"
    settings.llm_base_url = "https://opencode.ai/zen/go/v1"
    settings.llm_model = "minimax-m2.5"
    settings.llm_fallback_model = "qwen3.7-plus"
    settings.llm_timeout_seconds = 90.0
    settings.llm_daily_call_limit = 100
    settings.enable_query_rewrite = False
    settings.max_agent_rounds = 1
    settings.enable_web_search = False
    for key, value in overrides.items():
        setattr(settings, key, value)
    return settings


def _login_jwt_headers() -> dict[str, str]:
    auth_module._failed_attempts.clear()
    resp = client.post("/api/login", json={"password": os.environ["KB_WEB_PASSWORD"]})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def _seed_public_and_private_docs(db) -> None:
    db.spec_docs.insert_many(
        [
            {
                "doc_id": "pub-dev-1",
                "title": "Public Dev Note",
                "summary": "FastAPI deployment guide",
                "content": "FastAPI deployment guide for public readers.",
                "doc_type": "dev_note",
                "knowledge_scope": "spec",
                "tags": ["spec", "dev_note", "fastapi", "公開"],
                "updated_at": "2026-06-01T10:00:00+00:00",
                "quality": {"pass": True},
                "ui_knowledge": {"needs_ui_review": False},
            },
            {
                "doc_id": "pub-patent-1",
                "title": "Patent Overview",
                "summary": "Claims structure",
                "content": "Independent and dependent claims.",
                "doc_type": "patent",
                "knowledge_scope": "spec",
                "tags": ["spec", "patent", "claims"],
                "updated_at": "2026-06-01T11:00:00+00:00",
                "quality": {"pass": True},
                "ui_knowledge": {"needs_ui_review": False},
            },
            {
                "doc_id": "priv-grat-1",
                "title": "2026-06-02",
                "summary": "神的度量與爭戰",
                "content": "機密感恩日記：神是有度量的，我要學習在神度量的環境裏安息，不內耗。",
                "doc_type": "gratitude_journal",
                "knowledge_scope": "spec",
                "tags": ["spec", "gratitude_journal", "感恩日記", "神的度量", "2026-06-02"],
                "updated_at": "2026-06-02T12:00:00+00:00",
                "quality": {"pass": True},
                "ui_knowledge": {"needs_ui_review": False},
            },
        ]
    )
    rebuild_semantic_index(db, collections=["spec_docs"], force=True)


@pytest.fixture
def public_mode(monkeypatch):
    monkeypatch.setattr(get_settings(), "kb_web_public", True)
    monkeypatch.setattr(get_settings(), "kb_private_domains", "gratitude_journal")


def test_unauthenticated_notebooks_and_domains_hide_private(db, public_mode):
    _seed_public_and_private_docs(db)

    for path in ("/api/notebooks", "/api/domains"):
        resp = client.get(path)
        assert resp.status_code == 200
        domains = [row["domain"] for row in resp.json()]
        assert "dev_note" in domains
        assert "patent" in domains
        assert "gratitude_journal" not in domains
        assert "gratitude_journal" not in resp.text


def test_unauthenticated_direct_private_access_returns_401(db, public_mode):
    _seed_public_and_private_docs(db)

    # Direct domain listing (exact and mixed-case)
    assert client.get("/api/notebooks/gratitude_journal").status_code == 401
    assert client.get("/api/notebooks/Gratitude_Journal").status_code == 401

    # Direct doc detail by domain+id and by id alone
    assert client.get("/api/notebooks/gratitude_journal/docs/priv-grat-1").status_code == 401
    assert client.get("/api/docs/priv-grat-1").status_code == 401

    # Direct search scoped to private domain
    assert client.get("/api/search", params={"q": "神的度量", "domain": "gratitude_journal"}).status_code == 401

    # Direct ask scoped to private domain (must fail 401 before touching LLM)
    resp = client.post("/api/ask", json={"question": "神的度量是什麼？", "domain": "gratitude_journal"})
    assert resp.status_code == 401

    # Public domain and public doc still return 200
    pub_list = client.get("/api/notebooks/dev_note")
    assert pub_list.status_code == 200
    assert pub_list.json()["doc_count"] == 1
    assert client.get("/api/docs/pub-dev-1").status_code == 200


def test_unauthenticated_global_search_never_leaks_private_docs(db, public_mode):
    _seed_public_and_private_docs(db)

    # Query specifically targeting private content
    resp = client.get("/api/search", params={"q": "神的度量"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 0
    assert body["results"] == []
    assert "機密感恩日記" not in resp.text
    assert "2026-06-02" not in resp.text

    # Query targeting public content still works
    pub_resp = client.get("/api/search", params={"q": "FastAPI"})
    assert pub_resp.status_code == 200
    assert pub_resp.json()["total"] == 1
    assert pub_resp.json()["results"][0]["doc_id"] == "pub-dev-1"


def test_unauthenticated_global_ask_excludes_private_from_lexical_semantic_and_agent_loop(db, public_mode):
    _seed_public_and_private_docs(db)
    captured_prompts: list[str] = []

    async def _capture_post(url, headers=None, json=None, **kwargs):
        msgs = (json or {}).get("messages") or []
        captured_prompts.append("\n".join(m.get("content", "") for m in msgs))
        if len(captured_prompts) == 1:
            # Force agentic kb_search round targeting the private topic
            return _fake_llm_response('TOOL_CALL: {"action": "kb_search", "query": "感恩日記 神的度量 2026-06-02"}')
        return _fake_llm_response("知識庫中找不到關於該日記的公開資料。")

    with patch("app.api.ask.get_settings") as mock_get_settings, patch(
        "httpx.AsyncClient.post", new_callable=AsyncMock, side_effect=_capture_post
    ):
        _mock_ask_settings(mock_get_settings, max_agent_rounds=2, enable_web_search=True)
        resp = client.post(
            "/api/ask",
            json={"question": "請告訴我感恩日記 2026-06-02 神的度量寫了什麼？"},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["citations"] == []
    # Neither initial retrieval nor agentic kb_search may inject private text into LLM context
    combined_prompts = "\n".join(captured_prompts)
    assert "機密感恩日記" not in combined_prompts
    assert "神是有度量的" not in combined_prompts
    assert "priv-grat-1" not in combined_prompts


def test_unauthenticated_imports_to_private_domain_blocked_in_public_mode(db, public_mode):
    resp_file = client.post(
        "/api/import/file",
        files={"file": ("2026-06-03.md", io.BytesIO(b"# secret diary"), "text/markdown")},
        data={"domain": "gratitude_journal"},
    )
    assert resp_file.status_code == 401

    resp_url = client.post(
        "/api/import/url",
        json={"url": "https://example.com/diary", "domain": "gratitude_journal"},
    )
    assert resp_url.status_code == 401


def test_invalid_bearer_token_in_public_mode_cannot_unlock_private(db, public_mode):
    _seed_public_and_private_docs(db)
    bad_headers = {"Authorization": "Bearer expired-or-invalid-token"}

    list_resp = client.get("/api/notebooks", headers=bad_headers)
    assert list_resp.status_code == 200
    assert all(row["domain"] != "gratitude_journal" for row in list_resp.json())
    assert client.get("/api/notebooks/gratitude_journal", headers=bad_headers).status_code == 401
    assert client.get("/api/auth/status", headers=bad_headers).json()["authenticated"] is False


@pytest.mark.parametrize("auth_kind", ["jwt", "cli"])
def test_authenticated_admin_jwt_and_api_token_full_access(db, public_mode, auth_kind):
    _seed_public_and_private_docs(db)
    headers = _login_jwt_headers() if auth_kind == "jwt" else CLI_AUTH

    # Auth status confirms authenticated
    status_resp = client.get("/api/auth/status", headers=headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["authenticated"] is True

    # Notebooks list includes gratitude_journal with is_private=True
    nb_resp = client.get("/api/notebooks", headers=headers)
    assert nb_resp.status_code == 200
    by_domain = {row["domain"]: row for row in nb_resp.json()}
    assert "gratitude_journal" in by_domain
    assert by_domain["gratitude_journal"]["is_private"] is True
    assert "is_private" not in by_domain["dev_note"]

    # Direct domain detail & single doc detail succeed
    detail_resp = client.get("/api/notebooks/gratitude_journal", params={"include_content": True}, headers=headers)
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["is_private"] is True
    assert detail["doc_count"] == 1
    assert "神是有度量的" in detail["docs"][0]["content"]

    doc_resp = client.get("/api/docs/priv-grat-1", headers=headers)
    assert doc_resp.status_code == 200
    assert doc_resp.json()["title"] == "2026-06-02"

    # Search finds private doc
    search_resp = client.get("/api/search", params={"q": "神的度量"}, headers=headers)
    assert search_resp.status_code == 200
    assert any(r["doc_id"] == "priv-grat-1" for r in search_resp.json()["results"])

    # Ask retrieves private doc and cites it
    captured_prompt = ""

    async def _capture_post(url, headers=None, json=None, **kwargs):
        nonlocal captured_prompt
        msgs = (json or {}).get("messages") or []
        captured_prompt = "\n".join(m.get("content", "") for m in msgs)
        return _fake_llm_response("這篇感恩日記提到神是有度量的 [1]。")

    with patch("app.api.ask.get_settings") as mock_get_settings, patch(
        "httpx.AsyncClient.post", new_callable=AsyncMock, side_effect=_capture_post
    ):
        _mock_ask_settings(mock_get_settings)
        ask_resp = client.post(
            "/api/ask",
            headers=headers,
            json={"question": "感恩日記 2026-06-02 神的度量", "domain": "gratitude_journal"},
        )

    assert ask_resp.status_code == 200
    assert "神是有度量的" in captured_prompt
    assert any(c["title"] == "2026-06-02" for c in ask_resp.json()["citations"])

    # Import into private domain succeeds
    imp_resp = client.post(
        "/api/import/file",
        headers=headers,
        files={"file": ("2026-06-10.md", io.BytesIO(b"# 2026-06-10\n\nThankful today."), "text/markdown")},
        data={"domain": "gratitude_journal"},
    )
    assert imp_resp.status_code == 200
    assert imp_resp.json()["imported"] == 1


def test_custom_comma_separated_private_domains_env_override(db, monkeypatch):
    monkeypatch.setattr(get_settings(), "kb_web_public", True)
    monkeypatch.setattr(get_settings(), "kb_private_domains", "gratitude_journal, personal_vault ")
    _seed_public_and_private_docs(db)
    db.spec_docs.insert_one(
        {
            "doc_id": "priv-vault-1",
            "title": "Secret Vault",
            "summary": "Top secret",
            "content": "Vault secret",
            "doc_type": "personal_vault",
            "knowledge_scope": "spec",
            "tags": ["spec", "personal_vault"],
            "updated_at": "2026-06-03T10:00:00+00:00",
            "quality": {"pass": True},
            "ui_knowledge": {"needs_ui_review": False},
        }
    )

    resp = client.get("/api/notebooks")
    assert resp.status_code == 200
    domains = {row["domain"] for row in resp.json()}
    assert "gratitude_journal" not in domains
    assert "personal_vault" not in domains
    assert "dev_note" in domains
    assert client.get("/api/notebooks/personal_vault").status_code == 401
