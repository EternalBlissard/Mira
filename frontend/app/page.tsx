"use client";

import { useState } from "react";
import PhotoUpload from "@/components/PhotoUpload";
import ChatUI from "@/components/ChatUI";
import LookCardPanel from "@/components/LookCardPanel";
import type { SavedItem } from "@/lib/types";

export default function Home() {
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);

  const handleSaveItem = (item: SavedItem) => {
    setSavedItems((prev) =>
      prev.some((i) => i.id === item.id) ? prev : [...prev, item]
    );
  };

  return (
    <main className="flex h-screen">
      {/* Left: Upload */}
      <section className="w-72 border-r border-[var(--border)] p-4 flex flex-col gap-4 bg-white">
        <h1 className="text-xl font-bold text-[var(--accent)]">Mira</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Upload a selfie to get started
        </p>
        <PhotoUpload onUpload={setUploadedImageUrl} />
        {uploadedImageUrl && (
          <img
            src={uploadedImageUrl}
            alt="Uploaded"
            className="rounded-lg w-full object-cover"
          />
        )}
      </section>

      {/* Center: Chat */}
      <section className="flex-1 flex flex-col">
        <ChatUI
          imageUrl={uploadedImageUrl}
          onSaveItem={handleSaveItem}
        />
      </section>

      {/* Right: Look Card */}
      <section className="w-72 border-l border-[var(--border)] bg-white">
        <LookCardPanel items={savedItems} />
      </section>
    </main>
  );
}