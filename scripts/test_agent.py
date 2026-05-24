"""Manual test: run the Mira agent with a test message and print the conversation."""

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

from langchain_core.messages import HumanMessage
from app.agent import graph as graph_module

TEST_IMAGE = os.environ.get(
    "TEST_IMAGE_URL",
    "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=800",
)


async def main():
    print(f"=== Mira Agent Test ===")
    print(f"Image: {TEST_IMAGE}\n")
    
    fails: list[str] = []
    tokens_received = 0
    tools_called: list[str] = []
    tools_errored: list[str] = []

    initial_state = {
        "messages": [
            HumanMessage(content=f"Here's my selfie: {TEST_IMAGE}\nCan you analyze my skin and recommend some products?")
        ],
        "user_image_url": TEST_IMAGE,
        "beauty_profile": None,
        "tryon_results": [],
        "look_card_items": [],
        "session_id": "test-001",
    }

    print("--- Streaming events ---\n")
    try:
        async for event in graph_module.graph.astream_events(initial_state, version="v2"):
            kind = event["event"]
            if kind == "on_chat_model_stream":
                token = event["data"]["chunk"].content
                if token:
                    tokens_received += len(token)
                    print(token, end="", flush=True)
            elif kind == "on_tool_start":
                name = event["name"]
                tools_called.append(name)
                print(f"\n\n[TOOL START] {name}")
                print(f"   Input: {event['data'].get('input', '')}")
            elif kind == "on_tool_end":
                name = event["name"]
                output = str(event["data"].get("output", ""))
                # Treat empty or error-like tool output as a failure
                if not output.strip() or output.lower().startswith("error"):
                    tools_errored.append(name)
                    fails.append(f"Tool '{name}' returned error/empty output: {output[:120]}")
                preview = output[:200] + "..." if len(output) > 200 else output
                print(f"   Result: {preview}\n")
            elif kind == "on_chain_error" or kind == "on_llm_error":
                err = str(event["data"].get("error", "unknown error"))
                fails.append(f"Graph error [{kind}]: {err[:200]}")
    except Exception as exc:
        fails.append(f"Unhandled exception during stream: {exc}")
    # ── Post-run assertions ──────────────────────────────────────────────────
    if tokens_received == 0:
        fails.append("No LLM tokens received — agent may have short-circuited or crashed.")
    # ── Summary ─────────────────────────────────────────────────────────────
    print("\n\n=== Smoke Test Summary ===")
    print(f"  Tokens received : {tokens_received}")
    print(f"  Tools called    : {tools_called or 'none'}")
    print(f"  Tools errored   : {tools_errored or 'none'}")
    print(f"  Failures        : {len(fails)}")
    if fails:
        print("\n--- Failures ---")
        for i, f in enumerate(fails, 1):
            print(f"  [{i}] {f}")
        return len(fails)   # non-zero exit = CI fails
    print("\nAll checks passed.")
    return 0
if __name__ == "__main__":
    sys.exit(asyncio.run(main()))