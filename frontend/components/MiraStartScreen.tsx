"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PhotoUpload from "@/components/PhotoUpload";
import ChatMessages from "@/components/ChatMessages";
import ChatInput from "@/components/ChatInput";
import {
  useChatSession,
  SUGGESTED_PROMPTS,
} from "@/contexts/ChatSessionContext";

export default function MiraStartScreen() {
  const router = useRouter();
  const uploadSectionRef = useRef<HTMLDivElement>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [exiting, setExiting] = useState(false);

  const {
    pendingImageUrl,
    uploadedImageUrl,
    messages,
    isStreaming,
    isRestoring,
    sendMessage,
    retryLast,
    sessionId,
    handlePhotoUploaded,
    handleRetake,
    confirmAndEnterWorkspace,
  } = useChatSession();

  const awaitingConfirm = !!pendingImageUrl && !uploadedImageUrl;

  const handleConfirmAndGo = () => {
    setExiting(true);
    confirmAndEnterWorkspace();
    setTimeout(() => {
      router.push("/chat/workspace");
    }, 200);
  };

  const scrollToUpload = () => {
    setShowUpload(true);
    requestAnimationFrame(() => {
      uploadSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  if (isRestoring) {
    return (
      <main className="landing-page flex h-screen items-center justify-center">
        <p className="text-sm text-[var(--text-secondary)] animate-pulse">
          Restoring your session…
        </p>
      </main>
    );
  }

  return (
    <main className="landing-page min-h-screen flex flex-col">
      <div
        className={`flex-1 flex flex-col items-center justify-center px-4 py-10 transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="w-full max-w-lg flex flex-col items-center gap-6">
          <header className="text-center space-y-2">
            <h1 className="font-display text-5xl md:text-6xl font-semibold text-[var(--text-primary)] tracking-tight">
              Mira
            </h1>
            <p className="text-lg text-[var(--accent)] font-medium">
              Your AI beauty stylist
            </p>
            <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">
              Upload a selfie and explore makeup, hairstyles, and outfits in one
              conversation.
            </p>
          </header>

          <div className="w-full rounded-3xl bg-white/70 backdrop-blur-md shadow-[var(--shadow-soft)] border border-white/80 p-6 space-y-4">
            {!showUpload && !awaitingConfirm ? (
              <button
                type="button"
                onClick={scrollToUpload}
                className="btn-primary w-full justify-center"
              >
                Upload a selfie
              </button>
            ) : null}

            {showUpload && !awaitingConfirm && (
              <div ref={uploadSectionRef} className="space-y-3">
                <PhotoUpload
                  key={sessionId}
                  onUpload={handlePhotoUploaded}
                  compact
                />
              </div>
            )}

            {awaitingConfirm && pendingImageUrl && (
              <div className="space-y-3 pt-1">
                <div className="rounded-2xl overflow-hidden border border-[var(--border)] aspect-[3/4] max-h-64 mx-auto w-full max-w-xs">
                  <img
                    src={pendingImageUrl}
                    alt="Your selfie preview"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <p className="text-sm text-center text-[var(--text-secondary)]">
                  Look good?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmAndGo}
                    className="flex-1 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    Yes, use this
                  </button>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 py-2.5 rounded-full border border-[var(--border)] text-sm text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
                  >
                    Retake
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                disabled={isStreaming}
                className="text-xs px-3 py-1.5 rounded-full border border-[var(--border)] bg-white/60 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <div className="w-full max-h-64 flex flex-col gap-3">
              <ChatMessages
                messages={messages}
                retryLast={retryLast}
                className="px-1 max-h-48"
                maxBubbleWidth="85%"
              />
            </div>
          )}

          <div className="w-full">
            <ChatInput
              onSend={sendMessage}
              isStreaming={isStreaming}
              requireImage={false}
              placeholder="Or describe the look you want…"
              variant="start"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
