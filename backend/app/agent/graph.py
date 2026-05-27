from __future__ import annotations

import asyncio
import json
import os
import logging

from langchain_openai import ChatOpenAI
from langchain_core.messages import ToolMessage
from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from app.agent.state import MiraState
from app.agent.tools import ALL_TOOLS
from app.agent.prompts import MIRA_SYSTEM_PROMPT
from app.timeouts import LLM_TOTAL_TIMEOUT

log = logging.getLogger("mira.graph")

MODEL_PRIORITY = [
    "nebius-endpoint/deepseek-ai-DeepSeek-V4-Pro",
    "nebius-endpoint/moonshotai-Kimi-K2.6",
    "nvidia-endpoint/mistralai-mistral-large-3-675b-instruct-2512",
    "google-gemini/gemini-3.1-flash-lite",
]


def _get_llm(model: str | None = None) -> ChatOpenAI:
    model = model or os.environ.get("MIRA_LLM_MODEL", MODEL_PRIORITY[0])
    gateway = os.environ.get("TRUEFOUNDRY_GATEWAY_URL", "https://gateway.truefoundry.ai")
    base_url = gateway.rstrip("/")
    if not base_url.endswith("/api/inference/openai"):
        base_url += "/api/inference/openai"
    return ChatOpenAI(
        model=model,
        temperature=0.7,
        streaming=True,
        api_key=os.environ.get("TRUEFOUNDRY_API_KEY"),
        base_url=base_url,
    )


async def _try_llm_with_fallback(messages: list, tools: list) -> tuple:
    """Try models in priority order. Returns (response, model_name)."""
    override = os.environ.get("MIRA_LLM_MODEL")
    models = [override] if override else MODEL_PRIORITY
    last_err = None
    for model_name in models:
        try:
            log.info("Trying model: %s", model_name)
            llm = _get_llm(model_name).bind_tools(tools)
            response = await asyncio.wait_for(
                llm.ainvoke(messages),
                timeout=LLM_TOTAL_TIMEOUT,
            )
            log.info("Success with: %s", model_name)
            return response, model_name
        except asyncio.TimeoutError:
            log.warning(
                "Model %s timed out after %.0fs",
                model_name,
                LLM_TOTAL_TIMEOUT,
            )
            last_err = TimeoutError(
                f"{model_name} exceeded {LLM_TOTAL_TIMEOUT:.0f}s total limit"
            )
        except Exception as e:
            log.warning("Model %s failed: %s", model_name, str(e)[:120])
            last_err = e
    raise RuntimeError(f"All models failed. Last error: {last_err}")


def _extract_state_updates(state: MiraState) -> dict:
    """Scan recent ToolMessages and flush outputs into typed state fields."""
    new_tryons: list[dict] = []
    new_items: list[dict] = []
    new_beauty_profile: dict | None = None

    for msg in state["messages"]:
        if not isinstance(msg, ToolMessage):
            continue
        try:
            data = json.loads(msg.content) if isinstance(msg.content, str) else msg.content
        except (json.JSONDecodeError, TypeError):
            continue
        if not isinstance(data, dict):
            continue

        tool_name = getattr(msg, "name", "") or ""

        if tool_name == "try_on_makeup" and data.get("image_url"):
            new_tryons.append({
                "image_url": data["image_url"],
                "makeup_type": data.get("makeup_type", ""),
                "color": data.get("color", ""),
            })

        elif tool_name == "try_on_clothes" and data.get("image_url"):
            new_tryons.append({
                "image_url": data["image_url"],
                "makeup_type": "Clothing Try-On",
                "color": "",
            })

        elif tool_name == "try_on_hairstyle" and data.get("image_url"):
            new_tryons.append({
                "image_url": data["image_url"],
                "makeup_type": "Hairstyle Try-On",
                "color": "",
            })

        elif tool_name == "analyze_beauty_profile":
            normalized = {}
            for k, v in data.items():
                if isinstance(v, dict) and not v.get("error"):
                    normalized[k] = v.get("parsed", v)

            raw_skin = normalized.get("skin_analysis", {})
            skin_type_str = ""
            if isinstance(raw_skin.get("skin_type"), dict):
                skin_type_str = raw_skin["skin_type"].get("whole", {}).get("skin_type", "")
            elif isinstance(raw_skin.get("skin_type"), str):
                skin_type_str = raw_skin["skin_type"]

            concern_map = {
                "acne": "Acne",
                "wrinkle": "Wrinkles",
                "dark_circle_v2": "Dark Circles",
                "redness": "Redness",
                "oiliness": "Oiliness",
                "pore": "Pores",
                "eye_bag": "Eye Bags",
                "texture": "Texture",
            }
            concerns = []
            for key, label in concern_map.items():
                score_data = raw_skin.get(key)
                if isinstance(score_data, dict):
                    if score_data.get("ui_score", 100) < 70:
                        concerns.append(label)

            normalized["skin_analysis"] = {
                "skin_type": skin_type_str or "—",
                "concerns": concerns,
                "raw": raw_skin,
            }

            raw_tone = normalized.get("skin_tone", {})
            tone_results = raw_tone.get("results", {}) if isinstance(raw_tone, dict) else {}
            color_data = tone_results.get("color", {}) if isinstance(tone_results, dict) else {}
            skin_color = color_data.get("skin_color", "")

            normalized["skin_tone"] = {
                "tone": skin_color or raw_tone.get("skin_tone") or raw_tone.get("tone", ""),
                "undertone": raw_tone.get("undertone", ""),
            }

            new_beauty_profile = normalized

        elif tool_name == "add_to_look_card":
            item = data.get("item", {})
            meta = item.get("metadata", {})
            if isinstance(meta, str):
                try:
                    meta = json.loads(meta)
                except Exception:
                    meta = {}
            new_items.append({
                "name": meta.get("name", ""),
                "brand": meta.get("brand", ""),
                "category": item.get("type", ""),
                "price": meta.get("price", 0),
                "affiliate_link": meta.get("affiliate_link", ""),
                "image_url": item.get("image_url", ""),
            })

    updates: dict = {}
    if new_beauty_profile is not None:
        updates["beauty_profile"] = new_beauty_profile
    if new_tryons:
        existing_tryons = state.get("tryon_results") or []
        existing_urls = {t["image_url"] for t in existing_tryons}
        new_tryons = [t for t in new_tryons if t["image_url"] not in existing_urls]
        if new_tryons:
            updates["tryon_results"] = existing_tryons + new_tryons
    if new_items:
        existing_items = state.get("look_card_items") or []
        existing_names = {i["name"] for i in existing_items}
        new_items = [i for i in new_items if i["name"] not in existing_names]
        if new_items:
            updates["look_card_items"] = existing_items + new_items
    return updates


def _build_graph() -> StateGraph:

    async def agent_node(state: MiraState) -> dict:
        messages = state["messages"]
        system_msg = {"role": "system", "content": MIRA_SYSTEM_PROMPT}
        response, model = await _try_llm_with_fallback(
            [system_msg] + messages, ALL_TOOLS
        )
        log.info("Agent used model: %s", model)
        return {"messages": [response]}

    def should_continue(state: MiraState) -> str:
        last = state["messages"][-1]
        if hasattr(last, "tool_calls") and last.tool_calls:
            return "tools"
        return END

    def state_updater(state: MiraState) -> dict:
        return _extract_state_updates(state)

    graph = StateGraph(MiraState)
    graph.add_node("agent", agent_node)
    graph.add_node("tools", ToolNode(ALL_TOOLS))
    graph.add_node("state_updater", state_updater)

    graph.set_entry_point("agent")
    graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    graph.add_edge("tools", "state_updater")
    graph.add_edge("state_updater", "agent")

    return graph


graph: object = None  # set at startup via init_graph()


async def init_graph(db_url: str) -> None:
    """Call once from FastAPI lifespan. Keeps the DB connection open for app lifetime."""
    global graph
    url = db_url
    import psycopg
    conn = await psycopg.AsyncConnection.connect(url, autocommit=True)
    checkpointer = AsyncPostgresSaver(conn)
    await checkpointer.setup()
    graph = _build_graph().compile(checkpointer=checkpointer)
