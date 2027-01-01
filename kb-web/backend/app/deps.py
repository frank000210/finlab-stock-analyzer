from __future__ import annotations

import hmac
from functools import lru_cache
from typing import Optional

import jwt
from fastapi import Header, HTTPException
from pymongo import MongoClient
from pymongo.database import Database

from .config import get_settings

_AUTHENTICATED_IDENTITIES = frozenset({"cli", "web-user"})


@lru_cache
def _get_client() -> MongoClient:
    # NN3: one pooled client for the process lifetime instead of opening a
    # fresh MongoClient (and its connection pool) on every single request.
    return MongoClient(get_settings().kb_mongo_uri)


def get_db() -> Database:
    return _get_client()[get_settings().kb_mongo_db]


def _extract_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    token = (
        parts[1].strip()
        if len(parts) == 2 and parts[0].lower() == "bearer"
        else authorization.strip()
    )
    return token or None


def get_optional_auth(authorization: Optional[str] = Header(default=None)) -> Optional[str]:
    """解析可選憑證：有效 KB_API_TOKEN 回 'cli'、有效管理員 JWT 回 'web-user'，其餘回 None。"""
    token = _extract_token(authorization)
    if not token:
        return None

    settings = get_settings()
    if settings.kb_api_token and hmac.compare_digest(token, settings.kb_api_token):
        return "cli"

    try:
        jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        return "web-user"
    except Exception:
        return None


def is_authenticated_identity(identity: Optional[str]) -> bool:
    """回傳身份是否屬於已驗證管理員（JWT 或 KB_API_TOKEN）。"""
    return identity in _AUTHENTICATED_IDENTITIES


def is_authenticated_request(authorization: Optional[str] = Header(default=None)) -> bool:
    """FastAPI 依賴 helper：判斷請求是否帶有有效管理員 JWT 或 KB_API_TOKEN。"""
    return is_authenticated_identity(get_optional_auth(authorization))


def get_private_domains() -> frozenset[str]:
    """回傳小寫正規化的私密領域集合。"""
    return get_settings().private_domain_set


def is_private_domain(domain: Optional[str]) -> bool:
    """判斷領域名稱是否屬於私密領域（大小寫不敏感）。"""
    if not domain:
        return False
    return str(domain).strip().lower() in get_private_domains()


def require_domain_access(domain: Optional[str], identity: Optional[str]) -> None:
    """若存取私密領域但未登入管理員／未帶有效 API Token，一律回 HTTP 401。"""
    if domain and is_private_domain(domain) and not is_authenticated_identity(identity):
        raise HTTPException(
            status_code=401,
            detail="此領域為私密領域，請先登入管理員帳號。",
        )


def require_auth(authorization: Optional[str] = Header(default=None)) -> str:
    """Returns the caller identity ('web-user' or 'cli') or raises 401."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header.")

    identity = get_optional_auth(authorization)
    if not identity:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    return identity


def read_auth(authorization: Optional[str] = Header(default=None)) -> str:
    """唯讀端點（notebook 列表、問答）：
    - 若帶有有效 JWT / KB_API_TOKEN，回傳對應已驗證身份（可存取私密領域）。
    - 否則在公開模式下回 'anonymous'（僅可存取公開領域）；非公開模式下回 401。
    """
    identity = get_optional_auth(authorization)
    if identity is not None:
        return identity
    if get_settings().kb_web_public:
        return "anonymous"
    return require_auth(authorization)
