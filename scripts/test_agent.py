"""Manual test: run the Mira agent with a test message and print the conversation."""

import asyncio
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

from langchain_core.messages import HumanMessage
from app.agent.graph import graph

TEST_IMAGE = os.environ.get(
    "TEST_IMAGE_URL",
    "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=800",
)


async def main():
    print(f"=== Mira Agent Test ===")
    print(f"Image: {TEST_IMAGE}\n")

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
    async for event in graph.astream_events(initial_state, version="v2"):
        kind = event["event"]

        if kind == "on_chat_model_stream":
            token = event["data"]["chunk"].content
            if token:
                print(token, end="", flush=True)

        elif kind == "on_tool_start":
            print(f"\n\n🔧 TOOL CALL: {event['name']}")
            print(f"   Input: {event['data'].get('input', '')}")

        elif kind == "on_tool_end":
            output = str(event["data"].get("output", ""))
            preview = output[:200] + "..." if len(output) > 200 else output
            print(f"   Result: {preview}\n")

    print("\n\n=== Done ===")


if __name__ == "__main__":
    asyncio.run(main())