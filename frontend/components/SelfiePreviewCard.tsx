"use client";

import { useCallback, useState } from "react";

type AspectClass = "portrait" | "landscape" | "balanced";

interface Props {
  imageUrl: string;
  onChangePhoto: () => void;
}

export default function SelfiePreviewCard({ imageUrl, onChangePhoto }: Props) {
  const [aspectClass, setAspectClass] = useState<AspectClass>("balanced");

  const handleLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (!w || !h) return;
    const ratio = w / h;
    if (ratio < 0.87) setAspectClass("portrait");
    else if (ratio > 1.15) setAspectClass("landscape");
    else setAspectClass("balanced");
  }, []);

  return (
    <div className="flex flex-col items-center gap-2 w-full selfie-preview-in">
      <div
        className={`selfie-preview-card selfie-preview-card--${aspectClass} mx-auto`}
      >
        <div className="selfie-preview-card__frame">
          <img
            src={imageUrl}
            alt="Your selfie"
            className="selfie-preview-card__img"
            onLoad={handleLoad}
          />
        </div>
      </div>
      <p className="selfie-preview-status leading-tight">
        <span className="start-ready-check" aria-hidden>
          ✓
        </span>
        Your photo is ready ✨
      </p>
      <button
        type="button"
        onClick={onChangePhoto}
        className="text-sm text-[var(--accent)] hover:underline transition-colors py-0.5"
      >
        Change photo
      </button>
    </div>
  );
}
