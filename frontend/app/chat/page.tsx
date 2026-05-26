"use client";

import { useState, useEffect, useCallback } from "react";
import { useChat } from "@/hooks/useChat";
import PhotoUpload from "@/components/PhotoUpload";
import ChatUI from "@/components/ChatUI";
import LookCardPanel from "@/components/LookCardPanel";
import TryOnCarousel from "@/components/TryOnCarousel";
import type { SavedItem, TryOnResult } from "@/lib/types";
import { toast } from "sonner";

export default function Home() {
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [tryOnResults, setTryOnResults] = useState<TryOnResult[]>([]);

  const handleSaveItem = (item: SavedItem) => {
    setSavedItems((prev) =>
      prev.some((i) => i.id === item.id) ? prev : [...prev, item]
    );
  };

  const handleSessionRestored = useCallback(
    (data: { userImageUrl: string; tryOnResults: TryOnResult[]; savedItems: SavedItem[] }) => {
      if (data.userImageUrl) {
        setPendingImageUrl(data.userImageUrl);
        setUploadedImageUrl(data.userImageUrl);
      }
      if (data.tryOnResults.length > 0) {
        setTryOnResults(data.tryOnResults);
      }
      if (data.savedItems.length > 0) {
        setSavedItems(data.savedItems);
      }
    },
    [],
  );

  const { messages, isStreaming, isRestoring, sendMessage, error, retryLast, resetSession, sessionId } = useChat(
    uploadedImageUrl,
    (result) => {
      console.log("TryOn result added:", result.productName);
      setTryOnResults((prev) => [...prev, result]);
    },
    handleSaveItem,
    handleSessionRestored,
  );

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  useEffect(() => {
    if (uploadedImageUrl && messages.length === 0 && !isRestoring) {
      sendMessage("Here's my photo, what do you think?");
    }
  }, [uploadedImageUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleConfirm = () => {
    if (pendingImageUrl) setUploadedImageUrl(pendingImageUrl);
  };

  const handleRetake = () => {
    setPendingImageUrl(null);
    setUploadedImageUrl(null);
  };

  const handlePhotoUploaded = (url: string) => {
    setUploadedImageUrl(null);
    setPendingImageUrl(url);
  };

  const handleNewSession = () => {
    resetSession();
    setPendingImageUrl(null);
    setUploadedImageUrl(null);
    setSavedItems([]);
    setTryOnResults([]);
  };

  return (
    <main className="flex h-screen">
      {/* Left: Upload */}
      <section className="w-72 border-r border-[var(--border)] p-4 flex flex-col gap-4 bg-white">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-[var(--accent)]">Mira</h1>
          <button
            onClick={handleNewSession}
            className="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            title="Start a new session"
          >
            + New
          </button>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Upload a selfie to get started
        </p>

        <PhotoUpload
          key={sessionId}
          onUpload={handlePhotoUploaded}
          initialPreview={uploadedImageUrl ?? undefined}
        />

        {pendingImageUrl && !uploadedImageUrl && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-[var(--text-secondary)]">Look good?</p>
            <div className="flex gap-2">
              <button
                onClick={handleConfirm}
                className="flex-1 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Yes, use this
              </button>
              <button
                onClick={handleRetake}
                className="flex-1 py-2 rounded-lg border border-[var(--border)] text-sm text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
              >
                Retake
              </button>
            </div>
          </div>
        )}

        {uploadedImageUrl && (
          <button
            onClick={handleRetake}
            className="text-xs text-[var(--text-secondary)] underline self-start hover:text-[var(--accent)]"
          >
            Replace photo
          </button>
        )}
      </section>

      {/* Center: Chat */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex-1 min-h-0">
          {isRestoring ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-[var(--text-secondary)] animate-pulse">
                Restoring your session…
              </p>
            </div>
          ) : (
            <ChatUI
              imageUrl={uploadedImageUrl}
              onSaveItem={handleSaveItem}
              messages={messages}
              isStreaming={isStreaming}
              sendMessage={sendMessage}
              retryLast={retryLast}
            />
          )}
        </div>
        {tryOnResults.length > 0 && (
          <div className="h-80 border-t border-[var(--border)] overflow-y-auto flex-shrink-0">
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
        <LookCardPanel items={savedItems} sessionId={sessionId} />
      </section>
    </main>
  );
}
