"use client";

import { useState, useRef, useEffect } from "react";
import type { TryOnResult, SavedItem } from "@/lib/types";

interface Props {
  results: TryOnResult[];
  onSaveItem: (item: SavedItem) => void;
  onTryAnother: (productName: string) => void;
}

export default function TryOnCarousel({ results, onSaveItem, onTryAnother }: Props) {
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [view, setView] = useState<Record<string, "before" | "after">>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: scrollRef.current.scrollWidth, behavior: "smooth" });
  }, [results.length]);

  if (results.length === 0) return null;

  const scroll = (dir: "left" | "right") => {
    scrollRef.current?.scrollBy({ left: dir === "left" ? -220 : 220, behavior: "smooth" });
  };

  const handleSave = (result: TryOnResult) => {
    if (saved.has(result.id)) return;
    setSaved((prev) => new Set(prev).add(result.id));
    onSaveItem({
      id: result.id,
      imageUrl: result.afterUrl,
      productName: result.productName,
      price: result.productPrice,
    });
  };

  const toggleView = (id: string) => {
    setView((prev) => ({
      ...prev,
      [id]: prev[id] === "before" ? "after" : "before",
    }));
  };

  return (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide px-1">
        Try-On Results
      </p>

      <div className="relative group">
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 border border-[var(--border)] rounded-full w-8 h-8 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
        >
          &#8249;
        </button>

        <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin px-5">
        {results.map((result) => {
          const showBefore = view[result.id] === "before";
          const isSaved = saved.has(result.id);

          return (
            <div
              key={result.id}
              className="flex-shrink-0 w-52 rounded-2xl border border-[var(--border)] bg-white overflow-hidden shadow-sm"
            >
              {/* Image */}
              <div className="relative w-full h-48">
                <img
                  src={showBefore ? result.beforeUrl : result.afterUrl}
                  alt={result.productName}
                  className="w-full h-full object-cover object-top"
                />
                {/* Before/After toggle pill */}
                <button
                  onClick={() => toggleView(result.id)}
                  className="absolute top-2 right-2 text-xs bg-black/50 text-white px-2 py-0.5 rounded-full backdrop-blur-sm"
                >
                  {showBefore ? "Before" : "After"}
                </button>
              </div>

              {/* Info */}
              <div className="p-3 flex flex-col gap-2">
                <div>
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {result.productName}
                  </p>
                  {result.productPrice != null && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      ${result.productPrice.toFixed(2)}
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleSave(result)}
                    disabled={isSaved}
                    className={[
                      "flex-1 text-xs rounded-full py-1.5 font-medium transition-colors",
                      isSaved
                        ? "bg-green-100 text-green-700 cursor-default"
                        : "bg-[var(--accent)] text-white hover:opacity-90",
                    ].join(" ")}
                  >
                    {isSaved ? "Saved ✓" : "Love it"}
                  </button>
                  <button
                    onClick={() => onTryAnother(result.productName)}
                    className="flex-1 text-xs rounded-full py-1.5 font-medium border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  >
                    Try another
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        </div>

        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 border border-[var(--border)] rounded-full w-8 h-8 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
        >
          &#8250;
        </button>
      </div>
    </div>
  );
}