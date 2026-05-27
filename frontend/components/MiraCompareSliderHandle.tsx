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
    height: portrait ? 2 : "100%",
    width: portrait ? "100%" : 2,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    pointerEvents: "auto",
    boxShadow: "0 0 4px rgba(0,0,0,.35)",
    opacity: 0.35,
  };

  const buttonStyle: CSSProperties = {
    direction: "ltr",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.35rem",
    flexShrink: 0,
    width: "2.75rem",
    height: "2.75rem",
    borderRadius: "50%",
    border: "2px solid rgba(0,0,0,0.1)",
    background: "white",
    color: "#374151",
    pointerEvents: "auto",
    boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
    transform: portrait ? "rotate(90deg)" : undefined,
  };

  const arrowStyle: CSSProperties = {
    fontSize: "0.8rem",
    fontWeight: 700,
    lineHeight: 1,
    userSelect: "none",
  };

  return (
    <div data-rcs="handle" className="__rcs-handle-root" style={rootStyle}>
      <div className="__rcs-handle-line" style={lineStyle} />
      <div className="__rcs-handle-button" style={buttonStyle} aria-label="Drag to compare">
        <span aria-hidden="true" style={arrowStyle}>
          ←
        </span>
        <span aria-hidden="true" style={arrowStyle}>
          →
        </span>
      </div>
      <div className="__rcs-handle-line" style={lineStyle} />
    </div>
  );
}
