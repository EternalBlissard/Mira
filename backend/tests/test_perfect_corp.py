"""
Perfect Corp API smoke test.

Run from backend/:
    PYTHONPATH=. python -m tests.test_perfect_corp

Requires PERFECT_CORP_API_KEY in .env or environment.
Saves JSON fixtures to tests/fixtures/ for offline dev.
"""

import asyncio
import json
import os
import sys

import httpx

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

from app.services.perfect_corp import PerfectCorpClient, PerfectCorpError

# Direct CDN image URL (must serve raw image bytes, not HTML)
TEST_IMAGE = "https://images.unsplash.com/photo-1557296387-5358ad7997bb?w=800&q=80"

FIXTURES_DIR = os.path.join(os.path.dirname(__file__), "fixtures")


def save_fixture(name: str, data):
    os.makedirs(FIXTURES_DIR, exist_ok=True)
    path = os.path.join(FIXTURES_DIR, f"{name}.json")
    with open(path, "w") as f:
        json.dump(data, f, indent=2, default=str)
    print(f"  → saved {path}")


def show_parsed(parsed: dict, limit: int = 5):
    if not parsed:
        return
    items = list(parsed.items())
    for k, v in items[:limit]:
        print(f"    {k}: {v}")
    if len(items) > limit:
        print(f"    ... +{len(items) - limit} more")


async def smoke_test():
    api_key = os.environ.get("PERFECT_CORP_API_KEY")
    if not api_key:
        print("ERROR: PERFECT_CORP_API_KEY not set")
        sys.exit(1)

    client = PerfectCorpClient(api_key)
    passed = 0
    failed = 0
    skipped = 0

    # ── 1. Skin Analysis ───────────────────────────────────
    print("\n[1/5] Skin Analysis...")
    try:
        result = await client.analyze_skin(TEST_IMAGE)
        parsed = result.get("parsed", {})
        print(f"  ✓ Got skin analysis — {len(parsed)} concern scores")
        show_parsed(parsed)
        save_fixture("skin_analysis", result)
        passed += 1
    except (PerfectCorpError, Exception) as e:
        print(f"  ✗ Failed: {e}")
        failed += 1

    # ── 2. Skin Tone ──────────────────────────────────────
    print("\n[2/5] Skin Tone Analysis...")
    try:
        result = await client.analyze_skin_tone(TEST_IMAGE)
        parsed = result.get("parsed", {})
        print(f"  ✓ Got skin tone — parsed keys: {list(parsed.keys()) if parsed else 'none (see results.url)'}")
        show_parsed(parsed)
        save_fixture("skin_tone", result)
        passed += 1
    except (PerfectCorpError, Exception) as e:
        print(f"  ✗ Failed: {e}")
        failed += 1

    # ── 3. Face Analysis (may not exist in v2.0) ──────────
    print("\n[3/5] Face Analysis (experimental)...")
    try:
        result = await client.analyze_face(TEST_IMAGE)
        parsed = result.get("parsed", {})
        print(f"  ✓ Got face analysis — parsed keys: {list(parsed.keys()) if parsed else 'none'}")
        save_fixture("face_analysis", result)
        passed += 1
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            print("  ⊘ Skipped — endpoint not available in v2.0 (404)")
            skipped += 1
        else:
            print(f"  ✗ Failed: {e}")
            failed += 1
    except (PerfectCorpError, Exception) as e:
        print(f"  ✗ Failed: {e}")
        failed += 1

    # ── 4. Hairstyle Templates ────────────────────────────
    print("\n[4/5] Hairstyle Templates...")
    try:
        templates = await client.get_templates("hair-style")
        print(f"  ✓ Found {len(templates)} hairstyle templates")
        save_fixture("hairstyle_templates", templates)
        passed += 1
    except (PerfectCorpError, Exception) as e:
        print(f"  ✗ Failed: {e}")
        failed += 1

    # ── 5. Clothing Templates ─────────────────────────────
    print("\n[5/5] Clothing Templates...")
    try:
        templates = await client.get_templates("cloth")
        print(f"  ✓ Found {len(templates)} clothing templates")
        save_fixture("clothing_templates", templates)
        passed += 1
    except (PerfectCorpError, Exception) as e:
        print(f"  ✗ Failed: {e}")
        failed += 1

    # ── Summary ───────────────────────────────────────────
    print(f"\n{'='*40}")
    print(f"Results: {passed} passed, {failed} failed, {skipped} skipped")
    if failed == 0:
        print("Phase 0 smoke test PASSED ✓")
    else:
        print("Some tests failed — check errors above")


if __name__ == "__main__":
    asyncio.run(smoke_test())
