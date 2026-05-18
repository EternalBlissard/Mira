from __future__ import annotations

import asyncio
import json
import logging
import os

from langchain_core.tools import tool

from app.services.perfect_corp import PerfectCorpClient

log = logging.getLogger("mira.tools")

_client: PerfectCorpClient | None = None


def _get_client() -> PerfectCorpClient:
    global _client
    if _client is None:
        api_key = os.environ.get("PERFECT_CORP_API_KEY", "")
        _client = PerfectCorpClient(api_key)
    return _client


# ── Critical tools ────────────────────────────────────────


@tool
async def analyze_beauty_profile(image_url: str) -> dict:
    """Analyze a selfie photo for skin health, skin tone, and facial features.
    Runs all available analyses in parallel."""
    client = _get_client()

    async def safe_call(name, coro):
        try:
            return name, await coro
        except Exception as e:
            log.warning("Analysis %s failed: %s", name, str(e)[:100])
            return name, {"error": str(e)[:100]}

    results = await asyncio.gather(
        safe_call("skin_analysis", client.analyze_skin(image_url)),
        safe_call("skin_tone", client.analyze_skin_tone(image_url)),
        safe_call("face_analysis", client.analyze_face(image_url)),
    )

    profile = {}
    for name, data in results:
        if isinstance(data, dict) and "error" not in data:
            profile[name] = data.get("parsed", data)
        else:
            profile[name] = data

    return profile


@tool
async def try_on_makeup(image_url: str, effects: str) -> dict:
    """Apply virtual makeup to a photo. `effects` is a JSON string of
    makeup effects, e.g. '[{"type":"lipstick","color":"#CC3333"}]'.
    Returns the result image URL."""
    client = _get_client()
    parsed_effects = json.loads(effects)
    result = await client.makeup_vto(image_url, parsed_effects)
    return {
        "image_url": result.get("results", {}).get("url", ""),
        "task_id": result.get("task_id", ""),
    }


HARDCODED_PRODUCTS = [
    {"id": "p1", "name": "Hydrating Glow Serum", "brand": "GlowLab", "category": "skincare", "price": 34.99, "tags": ["hydration", "radiance", "dry_skin"]},
    {"id": "p2", "name": "Matte Velvet Lipstick - Ruby", "brand": "LuxLip", "category": "makeup", "price": 22.00, "tags": ["lipstick", "matte", "red"]},
    {"id": "p3", "name": "Anti-Acne Clearing Gel", "brand": "ClearSkin", "category": "skincare", "price": 18.50, "tags": ["acne", "oily_skin", "pore"]},
    {"id": "p4", "name": "SPF 50 Daily Sunscreen", "brand": "SunShield", "category": "skincare", "price": 28.00, "tags": ["sunscreen", "spf", "daily"]},
    {"id": "p5", "name": "Vitamin C Brightening Cream", "brand": "GlowLab", "category": "skincare", "price": 42.00, "tags": ["brightening", "dark_spots", "radiance"]},
    {"id": "p6", "name": "Smoky Eye Palette", "brand": "LuxLip", "category": "makeup", "price": 38.00, "tags": ["eyeshadow", "smoky", "palette"]},
    {"id": "p7", "name": "Retinol Night Repair Serum", "brand": "ClearSkin", "category": "skincare", "price": 55.00, "tags": ["wrinkle", "anti_aging", "night"]},
    {"id": "p8", "name": "Dewy Finish Foundation - Medium", "brand": "GlowLab", "category": "makeup", "price": 32.00, "tags": ["foundation", "dewy", "medium"]},
]


@tool
async def search_products(query: str, category: str = "") -> list[dict]:
    """Search for beauty products by keyword. Returns top 3 matches.
    Optional category filter: 'skincare' or 'makeup'."""
    q = query.lower()
    scored = []
    for p in HARDCODED_PRODUCTS:
        if category and p["category"] != category.lower():
            continue
        score = sum(1 for tag in p["tags"] if tag in q)
        if q in p["name"].lower() or q in p["brand"].lower():
            score += 2
        for word in q.split():
            if any(word in tag for tag in p["tags"]):
                score += 1
        if score > 0:
            scored.append((score, p))
    scored.sort(key=lambda x: -x[0])
    results = [p for _, p in scored[:3]]
    if not results:
        results = HARDCODED_PRODUCTS[:3]
    return results


# ── Stretch tools ─────────────────────────────────────────


@tool
async def try_on_clothes(image_url: str, template_id: str) -> dict:
    """Virtual try-on for clothing. Provide the person's photo URL and
    a clothing template_id (get IDs from list_templates)."""
    client = _get_client()
    result = await client.clothes_tryon(image_url, template_id)
    return {
        "image_url": result.get("results", {}).get("url", ""),
        "task_id": result.get("task_id", ""),
    }


@tool
async def try_on_hairstyle(image_url: str, template_id: str) -> dict:
    """Virtual try-on for hairstyles. Provide the person's photo URL and
    a hairstyle template_id (get IDs from list_templates)."""
    client = _get_client()
    result = await client.hairstyle_gen(image_url, template_id)
    return {
        "image_url": result.get("results", {}).get("url", ""),
        "task_id": result.get("task_id", ""),
    }


@tool
async def list_templates(feature: str) -> list[dict]:
    """List available templates for a feature. Valid features:
    'cloth', 'hair-style', 'makeup-vto'."""
    client = _get_client()
    templates = await client.get_templates(feature)
    return templates[:20]


@tool
async def add_to_look_card(item_type: str, image_url: str, metadata: str = "{}") -> dict:
    """Save an item to the user's look card. item_type is one of:
    'makeup', 'clothing', 'hairstyle', 'product'. metadata is optional
    JSON with extra details."""
    return {
        "status": "added",
        "item": {
            "type": item_type,
            "image_url": image_url,
            "metadata": json.loads(metadata),
        },
    }


@tool
async def get_look_card() -> dict:
    """Get the current items saved in the user's look card."""
    return {"items": [], "message": "Look card is managed via graph state. The agent should read tryon_results and look_card_items from state."}


ALL_TOOLS = [
    analyze_beauty_profile,
    try_on_makeup,
    search_products,
    try_on_clothes,
    try_on_hairstyle,
    list_templates,
    add_to_look_card,
    get_look_card,
]