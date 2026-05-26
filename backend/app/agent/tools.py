from __future__ import annotations

import asyncio
import json
import logging
import os

from langchain_core.tools import tool

from app.services.perfect_corp import PerfectCorpClient
from app.services.product_catalog import search_products as _catalog_search

log = logging.getLogger("mira.tools")

_client: PerfectCorpClient | None = None

def _extract_result_url(result: dict) -> str:
    r = result.get("results", {})
    if isinstance(r, dict):
        return r.get("url", "")
    if isinstance(r, list) and r:
        data = r[0].get("data", [])
        if data:
            return data[0].get("url", "")
    return ""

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
async def try_on_makeup(image_url: str, makeup_type: str, color: str = "#CC3333", intensity: int = 50) -> dict:
    """Apply virtual makeup to a photo. Multiple types can be combined with commas.
    makeup_type: 'lipstick', 'blush', 'eye_shadow', 'eye_liner', 'eyelashes', 'foundation', 'eyebrows', 'lip_liner'.
    color: hex color code like '#CC3333' (applied to all effects).
    intensity: 0-100, how strong the effect is (default 50)."""
    client = _get_client()

    def _build_effect(mt: str, col: str, intensity: int = 50) -> dict | None:
        effect_map = {
            "lipstick": {
                "category": "lip_color",
                "shape": {"name": "original"},
                "style": {"type": "full"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity}],
            },
            "blush": {
                "category": "blush",
                "pattern": {"name": "1color1"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity}],
            },
            "eye_shadow": {
                "category": "eye_shadow",
                "pattern": {"name": "1color1"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity}],
            },
            "eye_liner": {
                "category": "eye_liner",
                "pattern": {"name": "Arabic3"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity}],
            },
            "eyelashes": {
                "category": "eyelashes",
                "pattern": {"name": "Natural1"},
                "palettes": [{"color": col, "colorIntensity": intensity}],
            },
            "foundation": {
                "category": "foundation",
                "palettes": [{"color": col, "colorIntensity": intensity, "glowIntensity": 30, "coverageIntensity": 40}],
            },
            "eyebrows": {
                "category": "eyebrows",
                "pattern": {"type": "color"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity}],
            },
            "lip_liner": {
                "category": "lip_liner",
                "pattern": {"name": "Natural1"},
                "palettes": [{"color": col, "texture": "matte", "colorIntensity": intensity, "thickness": 50, "smoothness": 50}],
            },
        }
        return effect_map.get(mt.lower())

    types = [t.strip() for t in makeup_type.split(",")]
    effects = []
    for mt in types:
        effect = _build_effect(mt, color, intensity)
        if effect:
            effects.append(effect)

    if not effects:
        supported = ["lipstick", "blush", "eye_shadow", "eye_liner", "eyelashes", "foundation", "eyebrows", "lip_liner"]
        return {"error": f"Unsupported makeup type: {makeup_type}. Use: {supported}"}

    try:
        result = await client.makeup_vto(image_url, effects)
    except Exception as e:
        log.error("Makeup VTO failed: %s", str(e)[:200])
        return {"error": f"Makeup try-on failed: {str(e)[:100]}", "makeup_type": makeup_type, "color": color}
    return {
        "image_url": _extract_result_url(result),
        "task_id": result.get("task_id", ""),
        "makeup_type": makeup_type,
        "color": color,
    }


@tool
async def search_products(query: str, category: str = "") -> list[dict]:
    """Search the product catalog by semantic similarity.
    Returns top 5 matches. Optional category filter:
    'makeup', 'skincare', 'fashion', or 'hair'."""
    cat = category.strip() or None
    try:
        results = await _catalog_search(query, category=cat, limit=5)
    except Exception as e:
        log.error("Product search failed: %s", str(e)[:200])
        return [{"error": "Product search temporarily unavailable"}]
    return results


# ── Stretch tools ─────────────────────────────────────────


@tool
async def try_on_clothes(
    image_url: str,
    template_id: str = "",
    clothing_image_url: str = "",
    garment_category: str = "full_body",
) -> dict:
    """Virtual try-on for clothing. Provide the person's full-body photo URL and EITHER:
    - template_id: a pre-built outfit template (get IDs from list_templates), OR
    - clothing_image_url: any public URL of a clothing product image.
    garment_category: 'full_body', 'upper_body', or 'lower_body' (default: full_body)."""
    client = _get_client()
    if not template_id and not clothing_image_url:
        return {"error": "Provide either template_id or clothing_image_url"}
    result = await client.clothes_tryon_v3(
        image_url,
        template_id=template_id,
        ref_file_url=clothing_image_url,
        garment_category=garment_category,
    )
    log.info("cloth-v3 raw result keys: %s", list(result.keys()) if isinstance(result, dict) else type(result))
    log.info("cloth-v3 raw result: %s", json.dumps(result, indent=2, default=str)[:2000])
    url = _extract_result_url(result)
    log.info("cloth-v3 extracted URL: %s", url or "(empty)")
    return {
        "image_url": url,
        "task_id": result.get("task_id", ""),
    }


@tool
async def try_on_hairstyle(image_url: str, template_id: str) -> dict:
    """Virtual try-on for hairstyles. Provide the person's photo URL and
    a hairstyle template_id (get IDs from list_templates)."""
    client = _get_client()
    result = await client.hairstyle_gen(image_url, template_id)
    return {
        "image_url": _extract_result_url(result),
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