import { useState } from "react";
import type { SavedItem } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface Props {
  items: SavedItem[];
  sessionId: string;
  userName?: string;
}

export default function LookCardPanel({ items, sessionId, userName = "Guest" }: Props) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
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
  };

  return (
    <div className="p-4 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-sm">
          Your Look Card{" "}
          {items.length > 0 && (
            <span className="bg-[var(--accent)] text-white text-xs rounded-full px-2 py-0.5 ml-1">
              {items.length}
            </span>
          )}
        </h2>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          Items you love will appear here
        </p>
      ) : (
        <ul className="space-y-2 flex-1 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="flex gap-2 items-center">
              <div
                style={{ width: "80px", height: "80px", minWidth: "80px", minHeight: "80px" }}
                className="rounded overflow-hidden flex-shrink-0"
              >
                <img src={item.imageUrl} alt="" className="w-full h-full object-cover object-top" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{item.productName}</p>
                {item.price && (
                  <p className="text-xs text-[var(--text-secondary)]">${item.price}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <button
        onClick={handleDownload}
        disabled={downloading}
        className="w-full py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-medium
                   hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed mt-auto"
      >
        {downloading ? "Generating PDF…" : "⬇ Download Look Card"}
      </button>
    </div>
  );
}
