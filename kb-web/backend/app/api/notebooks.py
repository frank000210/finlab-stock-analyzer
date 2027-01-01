from __future__ import annotations

import re
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.database import Database

from knowledge_base.query import search_knowledge

from ..deps import (
    get_db,
    get_private_domains,
    is_authenticated_identity,
    is_private_domain,
    read_auth,
    require_domain_access,
)

router = APIRouter(prefix="/api", tags=["notebooks"])


def _serialize_doc(doc: dict[str, Any], *, include_content: bool = False) -> dict[str, Any]:
    doc_type = doc.get("doc_type") or ""
    item: dict[str, Any] = {
        "doc_id": doc.get("doc_id"),
        "title": doc.get("title") or doc.get("doc_id") or "",
        "summary": doc.get("summary") or "",
        "doc_type": doc_type,
        "updated_at": doc.get("updated_at"),
        "created_at": doc.get("created_at"),
        "relative_path": doc.get("relative_path"),
        "source_url": doc.get("source_url"),
        "tags": doc.get("tags") or [],
    }
    if is_private_domain(doc_type):
        item["is_private"] = True
    if include_content:
        item["content"] = doc.get("content") or ""
    return item


def _list_domains_impl(db: Database, identity: str) -> list[dict[str, Any]]:
    authenticated = is_authenticated_identity(identity)
    pipeline = [
        {
            "$group": {
                "_id": "$doc_type",
                "doc_count": {"$sum": 1},
                "last_updated": {"$max": "$updated_at"},
                "quality_failed": {
                    "$sum": {"$cond": [{"$eq": ["$quality.pass", False]}, 1, 0]}
                },
                "needs_review": {
                    "$sum": {
                        "$cond": [{"$eq": ["$ui_knowledge.needs_ui_review", True]}, 1, 0]
                    }
                },
            }
        },
        {"$sort": {"_id": 1}},
    ]
    rows = list(db.spec_docs.aggregate(pipeline))
    result: list[dict[str, Any]] = []
    for row in rows:
        raw_domain = row["_id"]
        private = is_private_domain(raw_domain)
        if private and not authenticated:
            continue
        item: dict[str, Any] = {
            "domain": raw_domain or "(未分類)",
            "doc_count": row["doc_count"],
            "last_updated": row["last_updated"],
            "quality_failed": row["quality_failed"],
            "needs_review": row["needs_review"],
        }
        if private:
            item["is_private"] = True
        result.append(item)
    return result


@router.get("/notebooks")
def list_notebooks(db: Database = Depends(get_db), identity: str = Depends(read_auth)):
    return _list_domains_impl(db, identity)


@router.get("/domains")
def list_domains(db: Database = Depends(get_db), identity: str = Depends(read_auth)):
    return _list_domains_impl(db, identity)


@router.get("/notebooks/{domain}")
def get_notebook_docs(
    domain: str,
    include_content: bool = Query(default=False),
    db: Database = Depends(get_db),
    identity: str = Depends(read_auth),
):
    require_domain_access(domain, identity)
    cursor = db.spec_docs.find({"doc_type": domain}).sort(
        [("title", -1), ("updated_at", -1)]
    )
    docs = [_serialize_doc(d, include_content=include_content) for d in cursor]
    return {
        "domain": domain,
        "is_private": is_private_domain(domain),
        "doc_count": len(docs),
        "docs": docs,
    }


@router.get("/notebooks/{domain}/docs/{doc_id}")
def get_notebook_doc_detail(
    domain: str,
    doc_id: str,
    db: Database = Depends(get_db),
    identity: str = Depends(read_auth),
):
    require_domain_access(domain, identity)
    doc = db.spec_docs.find_one({"doc_id": doc_id, "doc_type": domain})
    if not doc:
        raise HTTPException(status_code=404, detail="找不到指定文件。")
    require_domain_access(doc.get("doc_type"), identity)
    return _serialize_doc(doc, include_content=True)


@router.get("/docs/{doc_id}")
def get_doc_detail(
    doc_id: str,
    db: Database = Depends(get_db),
    identity: str = Depends(read_auth),
):
    doc = db.spec_docs.find_one({"doc_id": doc_id})
    if not doc:
        raise HTTPException(status_code=404, detail="找不到指定文件。")
    require_domain_access(doc.get("doc_type"), identity)
    return _serialize_doc(doc, include_content=True)


@router.get("/search")
def search_docs(
    q: str = Query(..., min_length=1, max_length=200),
    domain: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=50),
    db: Database = Depends(get_db),
    identity: str = Depends(read_auth),
):
    require_domain_access(domain, identity)
    authenticated = is_authenticated_identity(identity)
    excluded = None if authenticated else get_private_domains()

    query_text = q.strip()
    if not query_text:
        return {"query": "", "total": 0, "results": []}

    seen_ids: set[str] = set()
    matched: list[dict[str, Any]] = []

    # 1. Knowledge base hybrid search (lexical + semantic) with strict private exclusion
    kb_hits = search_knowledge(
        db=db,
        query_text=query_text,
        top_k=limit,
        include_tags=[domain] if domain else None,
        scope="spec",
        exclude_doc_types=excluded,
    )
    for item in kb_hits:
        doc = item.get("doc") or {}
        doc_type = doc.get("doc_type")
        if not authenticated and is_private_domain(doc_type):
            continue
        if domain and doc_type != domain:
            continue
        doc_id = str(doc.get("doc_id") or "")
        if not doc_id or doc_id in seen_ids:
            continue
        seen_ids.add(doc_id)
        matched.append(_serialize_doc(doc, include_content=False))

    # 2. Direct substring search on title / summary / content (excluding private domains)
    if len(matched) < limit:
        pattern = re.compile(re.escape(query_text), re.IGNORECASE)
        mongo_filter: dict[str, Any] = {
            "$or": [
                {"title": pattern},
                {"summary": pattern},
                {"content": pattern},
            ]
        }
        if domain:
            mongo_filter["doc_type"] = domain
        for doc in db.spec_docs.find(mongo_filter):
            if not authenticated and is_private_domain(doc.get("doc_type")):
                continue
            doc_id = str(doc.get("doc_id") or "")
            if not doc_id or doc_id in seen_ids:
                continue
            seen_ids.add(doc_id)
            matched.append(_serialize_doc(doc, include_content=False))
            if len(matched) >= limit:
                break

    return {
        "query": query_text,
        "domain": domain,
        "total": len(matched),
        "results": matched[:limit],
    }
