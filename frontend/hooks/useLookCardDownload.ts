"use client";

import { useState, useCallback } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function useLookCardDownload(sessionId: string, userName = "Guest") {
  const [downloading, setDownloading] = useState(false);

  const downloadLookCard = useCallback(async () => {
    setDownloading(true);
    try {
      const res = await fetch(`${API_BASE}/api/look-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, user_name: userName }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mira_look_card.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Download failed", e);
      alert("Could not generate PDF. Try again.");
    } finally {
      setDownloading(false);
    }
  }, [sessionId, userName]);

  return { downloading, downloadLookCard };
}
