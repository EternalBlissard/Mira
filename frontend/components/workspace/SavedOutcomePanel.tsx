"use client";

import { useMemo } from "react";
import type { SavedItem } from "@/lib/types";
import { useLookCardDownload } from "@/hooks/useLookCardDownload";
import SavedLookCard from "@/components/workspace/SavedLookCard";

interface Props {
  items: SavedItem[];
  sessionId: string;
  onRemix: (productName: string) => void;
  onToggleFavorite: (itemId: string) => void;
}

export default function SavedOutcomePanel({
  items,
  sessionId,
  onRemix,
  onToggleFavorite,
}: Props) {
  const { downloading, downloadLookCard } = useLookCardDownload(sessionId);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0)),
    [items],
  );

  const title =
    sortedItems.length === 1 ? "Your saved look" : "Saved looks";

  return (
    <aside className="workspace-panel workspace-panel--outcome workspace-panel-right flex flex-col min-h-0">
      <header className="shrink-0 mb-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {title}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          What you decided to keep
        </p>
      </header>

      <section className="flex-1 min-h-0 overflow-y-auto mb-4 scrollbar-thin">
        {sortedItems.length > 0 ? (
          <div className="outcome-stack">
            {sortedItems.map((item, index) => (
              <SavedLookCard
                key={item.id}
                item={item}
                hero={sortedItems.length === 1 && index === 0}
                onToggleFavorite={onToggleFavorite}
                onRemix={onRemix}
              />
            ))}
          </div>
        ) : (
          <div className="saved-look-placeholder">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No saved look yet
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed max-w-[12rem] mx-auto">
              When you love a transformation, save it from the center panel. Your
              final look will appear here.
            </p>
          </div>
        )}
      </section>

      <button
        type="button"
        onClick={downloadLookCard}
        disabled={downloading || items.length === 0}
        className="shrink-0 w-full py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {downloading ? "Generating PDF…" : "Download Look Card"}
      </button>
    </aside>
  );
}
