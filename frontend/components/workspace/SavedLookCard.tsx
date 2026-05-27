"use client";

import { useState } from "react";
import type { SavedItem } from "@/lib/types";
import { formatSavedAgo } from "@/lib/formatSavedAgo";
import { buildStyleSummary } from "@/lib/styleSummary";

interface Props {
  item: SavedItem;
  hero?: boolean;
  onToggleFavorite: (itemId: string) => void;
  onRemix: (productName: string) => void;
}

export default function SavedLookCard({
  item,
  hero = false,
  onToggleFavorite,
  onRemix,
}: Props) {
  const [downloading, setDownloading] = useState(false);
  const savedAgo = formatSavedAgo(item.savedAt);
  const styleSummary = buildStyleSummary(item);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(item.imageUrl);
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = item.productName.replace(/[^\w\s-]/g, "").trim() || "look";
      a.download = `mira-${safeName}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(item.imageUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article
      className={[
        "saved-look-card",
        hero ? "saved-look-card--hero" : "",
        item.isFavorite ? "saved-look-card--favorite" : "",
      ].join(" ")}
    >
      <div className="saved-look-card-image-wrap">
        <img
          src={item.imageUrl}
          alt={item.productName}
          className="look-card-image"
        />
      </div>
      <div className="saved-look-card-body">
        <div>
          <p className="saved-look-card-title">{item.productName}</p>
          {styleSummary && (
            <p className="saved-look-card-summary mt-0.5">{styleSummary}</p>
          )}
          {item.tags && item.tags.length > 0 && (
            <div className="saved-look-tag-chips mt-1.5">
              {item.tags.map((tag) => (
                <span key={tag} className="saved-look-tag-chip">
                  {tag}
                </span>
              ))}
            </div>
          )}
          {savedAgo && (
            <p className="saved-look-card-meta mt-1">{savedAgo}</p>
          )}
        </div>
        <div className="saved-look-card-actions">
          <button
            type="button"
            onClick={() => onToggleFavorite(item.id)}
            className={[
              "saved-look-card-action",
              item.isFavorite ? "saved-look-card-action--active" : "",
            ].join(" ")}
          >
            {item.isFavorite ? "♡ Favorited" : "♡ Favorite"}
          </button>
          <button
            type="button"
            onClick={() => onRemix(item.productName)}
            className="saved-look-card-action"
          >
            ↻ Remix
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="saved-look-card-action"
          >
            {downloading ? "…" : "⇩ Download"}
          </button>
        </div>
      </div>
    </article>
  );
}
