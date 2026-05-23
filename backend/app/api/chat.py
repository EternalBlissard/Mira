from __future__ import annotations

import json
import logging

from fastapi import APIRouter
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse
from langchain_core.messages import HumanMessage

from app.agent.graph import graph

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
        "beauty_profile": None,
        "tryon_results": [],
        "look_card_items": [],
        "session_id": request.session_id,
    }

    async def event_generator():
        try:
            async for event in graph.astream_events(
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