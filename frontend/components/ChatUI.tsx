"use client";

import type { SavedItem } from "@/lib/types";

interface Props {
  imageUrl: string | null;
  onSaveItem: (item: SavedItem) => void;
}

export default function ChatUI({ imageUrl, onSaveItem }: Props) {
  return (
    <div className="flex-1 flex items-center justify-center text-[var(--text-secondary)]">
      {imageUrl ? "Chat coming soon..." : "Upload a photo to start chatting"}
    </div>
  );
}