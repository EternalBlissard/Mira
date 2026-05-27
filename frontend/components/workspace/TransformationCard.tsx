"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import MiraCompareSliderHandle from "@/components/MiraCompareSliderHandle";
import type { SavedItem, TryOnResult } from "@/lib/types";
import { findTryOnForImage } from "@/lib/tryOnMatch";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false },
);

const ReactCompareSliderImage = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSliderImage),
  { ssr: false },
);

interface Props {
  afterUrl: string;
  beforeUrl: string;
  tryOnResults: TryOnResult[];
  onSaveItem: (item: SavedItem) => void;
  onTryAnother: (productName: string) => void;
}

export default function TransformationCard({
  afterUrl,
  beforeUrl,
  tryOnResults,
  onSaveItem,
  onTryAnother,
}: Props) {
  const [saved, setSaved] = useState(false);
  const [showCompare, setShowCompare] = useState(true);

  const meta = useMemo(
    () => findTryOnForImage(afterUrl, tryOnResults),
    [afterUrl, tryOnResults],
  );

  const productName = meta?.productName ?? "Your look";
  const canCompare = Boolean(beforeUrl && beforeUrl !== afterUrl);

  const handleSave = () => {
    if (saved) return;
    setSaved(true);
    onSaveItem({
      id: meta?.id ?? crypto.randomUUID(),
      imageUrl: afterUrl,
      productName,
      price: meta?.productPrice,
      savedAt: Date.now(),
    });
  };

  return (
    <div className="w-full rounded-3xl overflow-hidden bg-white/95 shadow-[0_12px_40px_rgba(42,40,38,0.08)]">
      <div className="chat-image-frame relative">
        {showCompare && canCompare ? (
          <ReactCompareSlider
            itemOne={
              <ReactCompareSliderImage
                src={beforeUrl}
                alt="Before"
                style={{ objectFit: "contain", objectPosition: "center" }}
              />
            }
            itemTwo={
              <ReactCompareSliderImage
                src={afterUrl}
                alt="After"
                style={{ objectFit: "contain", objectPosition: "center" }}
              />
            }
            handle={<MiraCompareSliderHandle />}
            className="h-full w-full max-h-[62vh]"
          />
        ) : (
          <img src={afterUrl} alt={productName} className="chat-image" />
        )}
        {canCompare && (
          <button
            type="button"
            onClick={() => setShowCompare((v) => !v)}
            className="absolute top-2 right-2 text-xs bg-black/50 text-white px-2.5 py-1 rounded-full backdrop-blur-sm z-10"
          >
            {showCompare ? "After only" : "Compare"}
          </button>
        )}
      </div>

      <div className="transformation-card-footer p-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saved}
          className={[
            "workspace-action-pill workspace-action-pill--primary flex-1 min-w-[8rem]",
            saved ? "opacity-70 cursor-default" : "",
          ].join(" ")}
        >
          {saved ? "♡ Saved" : "♡ Save look"}
        </button>
        <button
          type="button"
          onClick={() => onTryAnother(productName)}
          className="workspace-action-pill workspace-action-pill--outline flex-1 min-w-[8rem]"
        >
          ↻ Explore variations
        </button>
      </div>
    </div>
  );
}
