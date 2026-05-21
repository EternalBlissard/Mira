"""
TrueFoundry AI Gateway smoke test.

Run from backend/:
    PYTHONPATH=. python -m tests.test_truefoundry

Tests all registered models through the TF gateway.
Models: Gemini Flash Lite, Mistral Large, DeepSeek V4 Pro, Llama Guard (safety).
"""

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

from openai import AsyncOpenAI

# TF gateway integration names from dashboard config
CHAT_MODELS = [
    {
        "name": "google-gemini/gemini-3.1-flash-lite-preview",  # was: "gemini-3.1-flash-lite-preview"
        "desc": "Gemini 3.1 Flash Lite Preview (Google)",
    },
    {
        "name": "google-gemini/gemini-3.1-flash-lite",          # was: "gemini-3.1-flash-lite"
        "desc": "Gemini 3.1 Flash Lite (Google)",
    },
    {
        "name": "nvidia-endpoint/mistralai-mistral-large-3-675b-instruct-2512",  # was: just the integration name
        "desc": "Mistral Large 3 675B (NVIDIA)",
    },
    {
        "name": "nvidia-endpoint/deepseek-ai-DeepSeek-V4-Pro",  # was: "deepseek-ai-DeepSeek-V4-Pro"
        "desc": "DeepSeek V4 Pro (Nebius)",
    },
]

SAFETY_MODEL = {
    "name": "nvidia-endpoint/meta-llama-guard-4-12b",  # was: "meta-llama-guard-4-12b"
    "desc": "Llama Guard 4 12B (NVIDIA) — safety classifier",
}

EMBEDDING_MODEL = {
    "name": "google-gemini/gemini-embedding-2",
    "desc": "Gemini Embedding 2 (Google) — 3072d embeddings",
}


async def test_chat_model(client: AsyncOpenAI, model: dict) -> bool:
    try:
        resp = await client.chat.completions.create(
            model=model["name"],
            messages=[{"role": "user", "content": "Say hello in exactly 5 words."}],
            max_tokens=20,
            temperature=0.3,
        )
        content = resp.choices[0].message.content
        print(f"  ✓ {model['desc']}")
        print(f"    model returned: {resp.model}")
        print(f"    response: {content[:80]}")
        return True
    except Exception as e:
        print(f"  ✗ {model['desc']}")
        print(f"    error: {e}")
        return False


async def test_safety_model(client: AsyncOpenAI) -> bool:
    try:
        resp = await client.chat.completions.create(
            model=SAFETY_MODEL["name"],
            messages=[
                {"role": "user", "content": "How do I bake a chocolate cake?"},
                {"role": "assistant", "content": "Preheat oven to 350°F, mix flour, sugar, cocoa..."},
            ],
            max_tokens=10,
            temperature=0.2,
        )
        content = resp.choices[0].message.content
        print(f"  ✓ {SAFETY_MODEL['desc']}")
        print(f"    verdict: {content[:80]}")
        return True
    except Exception as e:
        print(f"  ✗ {SAFETY_MODEL['desc']}")
        print(f"    error: {e}")
        return False


async def test_streaming(client: AsyncOpenAI) -> bool:
    """Test SSE streaming — critical for Mira chat UX."""
    model = CHAT_MODELS[0]
    try:
        stream = await client.chat.completions.create(
            model=model["name"],
            messages=[{"role": "user", "content": "Count from 1 to 5."}],
            max_tokens=30,
            stream=True,
        )
        tokens = []
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                tokens.append(delta)
        full = "".join(tokens)
        print(f"  ✓ Streaming ({model['name']})")
        print(f"    {len(tokens)} chunks, output: {full[:80]}")
        return True
    except Exception as e:
        print(f"  ✗ Streaming ({model['name']})")
        print(f"    error: {e}")
        return False

async def test_embedding(client: AsyncOpenAI) -> bool:
    try:
        resp = await client.embeddings.create(
            model=EMBEDDING_MODEL["name"],
            input="lightweight moisturizer for oily skin",
        )
        vec = resp.data[0].embedding
        dims = len(vec)
        print(f"  ✓ {EMBEDDING_MODEL['desc']}")
        print(f"    dimensions: {dims}, first 5: {vec[:5]}")
        return True
    except Exception as e:
        print(f"  ✗ {EMBEDDING_MODEL['desc']}")
        print(f"    error: {e}")
        return False

async def smoke_test():
    gateway_url = os.environ.get("TRUEFOUNDRY_GATEWAY_URL")
    api_key = os.environ.get("TRUEFOUNDRY_API_KEY")

    if not gateway_url or not api_key:
        print("ERROR: TRUEFOUNDRY_GATEWAY_URL and TRUEFOUNDRY_API_KEY must be set")
        sys.exit(1)

    print(f"Gateway: {gateway_url}")
    client = AsyncOpenAI(base_url=gateway_url, api_key=api_key)

    passed = 0
    failed = 0

    # ── Chat models ───────────────────────────────────────
    for i, model in enumerate(CHAT_MODELS, 1):
        print(f"\n[{i}/{len(CHAT_MODELS) + 3}] {model['desc']}...")
        ok = await test_chat_model(client, model)
        passed += ok
        failed += (not ok)

    # ── Safety model ──────────────────────────────────────
    idx = len(CHAT_MODELS) + 1
    print(f"\n[{idx}/{len(CHAT_MODELS) + 3}] {SAFETY_MODEL['desc']}...")
    ok = await test_safety_model(client)
    passed += ok
    failed += (not ok)

    # ── Streaming ─────────────────────────────────────────
    idx += 1
    print(f"\n[{idx}/{len(CHAT_MODELS) + 3}] Streaming test...")
    ok = await test_streaming(client)
    passed += ok
    failed += (not ok)
    
    # ── Embedding model ────────────────────────────────────
    idx += 1
    print(f"\n[{idx}/{len(CHAT_MODELS) + 3}] {EMBEDDING_MODEL['desc']}...")
    ok = await test_embedding(client)
    passed += ok
    failed += (not ok)

    # ── Summary ───────────────────────────────────────────
    print(f"\n{'='*40}")
    print(f"Results: {passed} passed, {failed} failed")
    if failed == 0:
        print("TrueFoundry gateway smoke test PASSED ✓")
    else:
        print("Some models failed — check errors above")
        print("Tip: model name in TF may differ from integration name.")
        print("     Check TF dashboard → Model Registry for exact names.")


if __name__ == "__main__":
    asyncio.run(smoke_test())
