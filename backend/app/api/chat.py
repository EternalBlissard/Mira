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
                    yield {"event": "tool_end", "data": json.dumps({
                        "tool": event["name"],
                        "result": str(event["data"].get("output", ""))[:500],
                    })}
        except Exception as e:
            log.exception("Stream error")
            yield {"event": "error", "data": json.dumps({"error": str(e)[:200]})}
        yield {"event": "done", "data": "{}"}

    return EventSourceResponse(event_generator())