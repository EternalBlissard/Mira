"""Product catalog search service backed by pgvector."""

from __future__ import annotations

import json
import logging
import os

import psycopg2
from openai import OpenAI

log = logging.getLogger("mira.product_catalog")

_tf_client: OpenAI | None = None
_db_url: str | None = None

EMBED_MODEL = "google-gemini/gemini-embedding-2"
EMBED_DIMS = 1536


def _get_tf_client() -> OpenAI:
    global _tf_client
    if _tf_client is None:
        _tf_client = OpenAI(
            api_key=os.environ["TRUEFOUNDRY_API_KEY"],
            base_url=os.environ["TRUEFOUNDRY_GATEWAY_URL"],
        )
    return _tf_client


def _get_db_url() -> str:
    global _db_url
    if _db_url is None:
        _db_url = os.environ["DATABASE_URL"]
    return _db_url


def _embed_query(text: str) -> list[float]:
    client = _get_tf_client()
    resp = client.embeddings.create(model=EMBED_MODEL, input=text)
    return resp.data[0].embedding[:EMBED_DIMS]


async def search_products(
    query: str,
    category: str | None = None,
    limit: int = 5,
) -> list[dict]:
    """Semantic search over product catalog using pgvector cosine similarity."""
    embedding = _embed_query(query)
    emb_str = json.dumps(embedding)

    where_clause = ""
    params: list = [emb_str, emb_str, limit]
    if category:
        where_clause = "WHERE category = %s"
        params = [emb_str, category, emb_str, limit]

    if category:
        sql = """
            SELECT id, name, brand, category, subcategory, price,
                   description, skin_types,
                   1 - (embedding <=> %s::vector) AS similarity
            FROM products
            WHERE category = %s
            ORDER BY embedding <=> %s::vector
            LIMIT %s
        """
    else:
        sql = """
            SELECT id, name, brand, category, subcategory, price,
                   description, skin_types,
                   1 - (embedding <=> %s::vector) AS similarity
            FROM products
            ORDER BY embedding <=> %s::vector
            LIMIT %s
        """

    conn = psycopg2.connect(_get_db_url())
    try:
        cur = conn.cursor()
        cur.execute(sql, params)
        rows = cur.fetchall()
        cur.close()
    finally:
        conn.close()

    results = []
    for row in rows:
        results.append({
            "id": row[0],
            "name": row[1],
            "brand": row[2],
            "category": row[3],
            "subcategory": row[4],
            "price": float(row[5]) if row[5] else 0,
            "description": row[6],
            "skin_types": row[7] or [],
            "similarity": round(float(row[8]), 4),
        })

    return results