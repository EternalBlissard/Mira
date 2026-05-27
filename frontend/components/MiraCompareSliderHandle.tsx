"use client";

import type { CSSProperties } from "react";
import { useReactCompareSliderContext } from "react-compare-slider";

/** Compare slider handle with visible ← → cues inside the circle. */
export default function MiraCompareSliderHandle() {
  const { disabled, portrait } = useReactCompareSliderContext();

  const rootStyle: CSSProperties = {
    boxSizing: "border-box",
    position: "relative",
    display: "inline-flex",
    flexDirection: portrait ? "row" : "column",
    placeItems: "center",
    width: portrait ? "100%" : undefined,
    height: portrait ? undefined : "100%",
    cursor: disabled ? "not-allowed" : portrait ? "ns-resize" : "ew-resize",
    pointerEvents: "none",
  };

  const lineStyle: CSSProperties = {
    flexGrow: 1,
    height: portrait ? 3 : "100%",
    width: portrait ? "100%" : 3,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    pointerEvents: "auto",
    boxShadow: "0 0 8px rgba(0, 0, 0, 0.35)",
    opacity: 1,
  };

  const buttonWrapStyle: CSSProperties = {
    transform: portrait ? "rotate(90deg)" : undefined,
    display: "flex",
    flexShrink: 0,
  };

  const arrowStyle: CSSProperties = {
    fontSize: "0.95rem",
    fontWeight: 700,
    lineHeight: 1,
    userSelect: "none",
  };

  return (
    <div data-rcs="handle" className="__rcs-handle-root" style={rootStyle}>
      <div className="__rcs-handle-line" style={lineStyle} />
      <div style={buttonWrapStyle}>
        <div
          className="compare-handle-btn"
          aria-label="Drag to compare"
          style={disabled ? { opacity: 0.5, pointerEvents: "none" } : undefined}
        >
          <span aria-hidden="true" style={arrowStyle}>
            ←
          </span>
          <span aria-hidden="true" style={arrowStyle}>
            →
          </span>
        </div>
      </div>
      <div className="__rcs-handle-line" style={lineStyle} />
    </div>
  );
}
