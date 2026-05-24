from __future__ import annotations

import json
import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse
from langchain_core.messages import HumanMessage

from app.agent import graph as graph_module

log = logging.getLogger("mira.chat")
router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    session_id: str
    image_url: str = ""


@router.post("/api/chat")
async def chat(request: ChatRequest):
    content = request.message
    if request.image_url:
        content += f"\n[User's photo: {request.image_url}]"

    initial_state = {
        "messages": [HumanMessage(content=content)],
        "user_image_url": request.image_url,
    }

    async def event_generator():
        try:
            async for event in graph_module.graph.astream_events(
                initial_state,
                config={"configurable": {"thread_id": request.session_id}},
                version="v2",
            ):
                kind = event["event"]
                if kind == "on_chat_model_stream":
                    token = event["data"]["chunk"].content
                    if token:
                        yield {"event": "token", "data": json.dumps({"token": token})}
                elif kind == "on_tool_start":
                    yield {"event": "tool_start", "data": json.dumps({"tool": event["name"]})}
                elif kind == "on_tool_end":
                    output = event["data"].get("output", "")
                    tool_name = event["name"]
                    # Unwrap ToolMessage
                    if hasattr(output, "content"):
                        output = output.content
                    # Parse string JSON
                    if isinstance(output, str):
                        try:
                            output = json.loads(output)
                        except (json.JSONDecodeError, TypeError):
                            pass
                    image_url = ""
                    if isinstance(output, dict):
                        image_url = output.get("image_url", "")
                        result_str = json.dumps(output)[:500]
                    else:
                        result_str = str(output)[:500]
                    yield {"event": "tool_end", "data": json.dumps({
                        "tool": tool_name,
                        "result": result_str,
                        "image_url": image_url,
                        "makeup_type": output.get("makeup_type", "") if isinstance(output, dict) else "",
                        "color": output.get("color", "") if isinstance(output, dict) else "",
                    })}
        except Exception as e:
            log.exception("Stream error")
            yield {"event": "error", "data": json.dumps({"error": str(e)[:200]})}
        yield {"event": "done", "data": "{}"}

    return EventSourceResponse(event_generator())


@router.get("/api/session/{session_id}")
async def get_session(session_id: str):
    """Restore a persisted session: messages, tryon results, look card items."""
    config = {"configurable": {"thread_id": session_id}}
    state = await graph_module.graph.aget_state(config)

    if state is None or not state.values:
        raise HTTPException(status_code=404, detail="Session not found")

    values = state.values
    raw_messages = values.get("messages") or []

    messages = []
    pending_images: list[str] = []

    for msg in raw_messages:
        if msg.type == "tool":
            try:
                data = json.loads(msg.content) if isinstance(msg.content, str) else msg.content
                if isinstance(data, dict) and data.get("image_url"):
                    pending_images.append(data["image_url"])
            except (json.JSONDecodeError, TypeError):
                pass
            continue

        content = msg.content if isinstance(msg.content, str) else ""
        if not content.strip():
            continue

        role = "user" if msg.type == "human" else "assistant"

        images: list[str] = []
        if role == "assistant" and pending_images:
            images = list(pending_images)
            pending_images.clear()

        messages.append({"role": role, "content": content, "images": images})

    return {
        "messages": messages,
        "tryon_results": values.get("tryon_results") or [],
        "look_card_items": values.get("look_card_items") or [],
        "beauty_profile": values.get("beauty_profile") or {},
        "user_image_url": values.get("user_image_url") or "",
    }