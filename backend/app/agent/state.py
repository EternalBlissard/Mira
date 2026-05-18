from __future__ import annotations

from typing import Annotated, TypedDict

from langgraph.graph.message import add_messages


class MiraState(TypedDict):
    messages: Annotated[list, add_messages]
    user_image_url: str
    beauty_profile: dict | None
    tryon_results: list[dict]
    look_card_items: list[dict]
    session_id: str
