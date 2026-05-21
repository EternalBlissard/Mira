#!/usr/bin/env python3
"""Seed the products table with synthetic catalog data.
Uses Gemini via TrueFoundry gateway for generation,
text-embedding-3-small via TrueFoundry for embeddings."""

import json
import os
import sys

import psycopg2
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

DB_URL = os.environ["DATABASE_URL"]
TF_KEY = os.environ["TRUEFOUNDRY_API_KEY"]
TF_URL = os.environ["TRUEFOUNDRY_GATEWAY_URL"]

client = OpenAI(api_key=TF_KEY, base_url=TF_URL)

CATEGORIES = ["makeup", "skincare", "fashion", "hair"]

GENERATION_PROMPT = """Generate exactly 60 realistic {category} products as a JSON array.
Each object must have these fields:
- name (str): product name
- brand (str): realistic brand name
- subcategory (str): specific type within {category}
- price (float): USD price between 8 and 120
- description (str): 1-2 sentence product description
- ingredients (str or null): ingredient list (required for makeup/skincare, null for fashion/hair)
- skin_types (list[str]): applicable skin types from ["oily", "dry", "combination", "sensitive", "normal", "all"]

Return ONLY the JSON array, no markdown fences or extra text."""


def generate_products(category: str) -> list[dict]:
    print(f"  Generating {category} products...")
    resp = client.chat.completions.create(
        model="google-gemini/gemini-3.1-flash-lite",
        messages=[{"role": "user", "content": GENERATION_PROMPT.format(category=category)}],
        temperature=0.9,
        max_tokens=8000,
    )
    text = resp.choices[0].message.content.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1].rsplit("```", 1)[0]
    products = json.loads(text)
    for p in products:
        p["category"] = category
    print(f"    Got {len(products)} products")
    return products


import time

def embed_products(products: list[dict]) -> list[list[float]]:
    print(f"  Embedding {len(products)} products...")
    texts = [
        f"{p['name']} {p['brand']} {p['description']} {p['category']}"
        for p in products
    ]
    all_embeddings = []
    for i, text in enumerate(texts):
        for attempt in range(3):
            try:
                resp = client.embeddings.create(
                    model="google-gemini/gemini-embedding-2",
                    input=text,
                )
                all_embeddings.append(resp.data[0].embedding[:1536])
                break
            except Exception as e:
                if "429" in str(e):
                    wait = 15 if attempt == 0 else 30
                    print(f"    Rate limited at {i}, waiting {wait}s...")
                    time.sleep(wait)
                else:
                    raise
        if (i + 1) % 50 == 0:
            print(f"    {i + 1}/{len(texts)} embedded...")
        if (i + 1) % 90 == 0:
            print(f"    Cooling down 60s to avoid rate limit...")
            time.sleep(60)
    print(f"    Got {len(all_embeddings)} embeddings")
    return all_embeddings


def insert_products(products: list[dict], embeddings: list[list[float]]):
    print(f"  Inserting {len(products)} rows into DB...")
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()
    cur.execute("TRUNCATE products RESTART IDENTITY;")

    sql = """
        INSERT INTO products
            (name, brand, category, subcategory, price, description,
             ingredients, skin_types, image_url, affiliate_url, embedding)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    for p, emb in zip(products, embeddings):
        skin_types = p.get("skin_types") or ["all"]
        cur.execute(sql, (
            p["name"],
            p["brand"],
            p["category"],
            p.get("subcategory", ""),
            p.get("price", 0),
            p["description"],
            p.get("ingredients"),
            skin_types,
            p.get("image_url"),
            p.get("affiliate_url"),
            json.dumps(emb),
        ))

    conn.commit()
    cur.execute("SELECT count(*) FROM products;")
    count = cur.fetchone()[0]
    print(f"    {count} rows in products table")
    cur.close()
    conn.close()


def main():
    print("=== Mira Catalog Seeder ===\n")

    all_products = []
    for cat in CATEGORIES:
        products = generate_products(cat)
        all_products.extend(products)

    print(f"\nTotal products: {len(all_products)}")

    embeddings = embed_products(all_products)
    insert_products(all_products, embeddings)

    print("\nDone. Catalog seeded.")


if __name__ == "__main__":
    main()