from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from app.agent import graph as graph_module
from app.services.look_card import generate_look_card

log = logging.getLogger("mira.look_card_api")
router = APIRouter()


class LookCardRequest(BaseModel):
    session_id: str
    user_name: str = "Guest"


@router.post("/api/look-card")
async def download_look_card(req: LookCardRequest):
    config = {"configurable": {"thread_id": req.session_id}}
    state = await graph_module.graph.aget_state(config)

    if state is None or not state.values:
        raise HTTPException(status_code=404, detail="Session not found or empty")

    values = state.values
    beauty_profile = values.get("beauty_profile") or {}
    tryon_results = values.get("tryon_results") or []
    look_card_items = values.get("look_card_items") or []

    try:
        pdf_bytes = generate_look_card(
            session_id=req.session_id,
            user_name=req.user_name,
            beauty_profile=beauty_profile,
            tryon_results=tryon_results,
            look_card_items=look_card_items,
        )
    except Exception as e:
        log.exception("PDF generation failed")
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"mira_look_card_{req.session_id[:8]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )