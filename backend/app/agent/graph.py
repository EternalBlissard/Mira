from __future__ import annotations

import os
import logging

from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, END
from langgraph.prebuilt import ToolNode

from app.agent.state import MiraState
from app.agent.tools import ALL_TOOLS
from app.agent.prompts import MIRA_SYSTEM_PROMPT

log = logging.getLogger("mira.graph")

MODEL_PRIORITY = [
    "nvidia-endpoint/meta-llama-guard-4-12b",
    "nvidia-endpoint/mistralai-mistral-large-3-675b-instruct-2512",
    "google-gemini/gemini-3.1-flash-lite",
    "google-gemini/gemini-3.1-flash-lite-preview",
    "nvidia-endpoint/deepseek-ai-DeepSeek-V4-Pro",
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
            response = await llm.ainvoke(messages)
            log.info("Success with: %s", model_name)
            return response, model_name
        except Exception as e:
            log.warning("Model %s failed: %s", model_name, str(e)[:120])
            last_err = e
            continue

    raise RuntimeError(f"All models failed. Last error: {last_err}")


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

    graph = StateGraph(MiraState)
    graph.add_node("agent", agent_node)
    graph.add_node("tools", ToolNode(ALL_TOOLS))

    graph.set_entry_point("agent")
    graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    graph.add_edge("tools", "agent")

    return graph


graph = _build_graph().compile()