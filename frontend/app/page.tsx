"use client";

import { useState, useEffect } from "react";
import { useChat } from "@/hooks/useChat";          // add this import
import PhotoUpload from "@/components/PhotoUpload";
import ChatUI from "@/components/ChatUI";
import LookCardPanel from "@/components/LookCardPanel";
import TryOnCarousel from "@/components/TryOnCarousel";
import type { SavedItem, TryOnResult } from "@/lib/types";   // add TryOnResult

export default function Home() {
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [tryOnResults, setTryOnResults] = useState<TryOnResult[]>([]);

  // ← ADD HERE
  const { messages, isStreaming, sendMessage } = useChat(
    uploadedImageUrl,
    (result) => setTryOnResults((prev) => [...prev, result])
  );
  
  // TEMP: remove after testing
  useEffect(() => {
    if (!uploadedImageUrl) return;
    setTryOnResults([{
      id: "test-1",
      beforeUrl: uploadedImageUrl,
      afterUrl: uploadedImageUrl,
      productName: "Red Matte Lipstick",
      productPrice: 24.99,
    }]);
  }, [uploadedImageUrl]);



  const handleSaveItem =  (item: SavedItem) => {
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
        {/* {uploadedImageUrl && (
          <img
            src={uploadedImageUrl}
            alt="Uploaded"
            className="rounded-lg w-full object-cover"
          />
        )} */}
      </section>

      {/* Center: Chat */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex-1 min-h-0">
          <ChatUI
            imageUrl={uploadedImageUrl}
            onSaveItem={handleSaveItem}
            messages={messages}
            isStreaming={isStreaming}
            sendMessage={sendMessage}
          />
        </div>
        {tryOnResults.length > 0 && (
          <div className="h-72 border-t border-[var(--border)] overflow-y-auto flex-shrink-0">
            <TryOnCarousel
              results={tryOnResults}
              onSaveItem={handleSaveItem}
              onTryAnother={(productName) =>
                sendMessage(`Try something else instead of ${productName}`)
              }
            />
          </div>
        )}
      </div>

      {/* Right: Look Card */}
      <section className="w-72 border-l border-[var(--border)] p-4 flex flex-col gap-4 bg-white overflow-y-auto">
        <LookCardPanel items={savedItems} />
      </section>
    </main>
  );
}

