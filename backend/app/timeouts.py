"""Shared timeout settings for LLM gateway and SSE streaming."""

from __future__ import annotations

import os


def _float_env(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return float(raw)


# Per-model attempt cap (graph fallback loop).
LLM_TOTAL_TIMEOUT = _float_env("MIRA_LLM_TOTAL_TIMEOUT", 120.0)

# Max silence between SSE/graph events while waiting on the LLM.
LLM_IDLE_TIMEOUT = _float_env("MIRA_LLM_IDLE_TIMEOUT", 60.0)

# Max silence after tool_start until tool_end (Perfect Corp can be slow).
TOOL_IDLE_TIMEOUT = _float_env("MIRA_TOOL_IDLE_TIMEOUT", 180.0)
