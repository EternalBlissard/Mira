"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PhotoUpload from "@/components/PhotoUpload";
import SelfiePreviewCard from "@/components/SelfiePreviewCard";
import ChatInput from "@/components/ChatInput";
import {
  useChatSession,
  SUGGESTED_PROMPT_CHIPS,
} from "@/contexts/ChatSessionContext";

export default function MiraStartScreen() {
  const router = useRouter();
  const uploadSectionRef = useRef<HTMLDivElement>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [justBecameReady, setJustBecameReady] = useState(false);

  const {
    pendingImageUrl,
    uploadedImageUrl,
    isStreaming,
    isRestoring,
    sendMessage,
    sessionId,
    handlePhotoUploaded,
    handleRetake,
    confirmAndEnterWorkspace,
  } = useChatSession();

  const photoReady = !!pendingImageUrl;

  const enterWorkspaceIfNeeded = useCallback(() => {
    if (pendingImageUrl && !uploadedImageUrl) {
      setExiting(true);
      confirmAndEnterWorkspace();
      setTimeout(() => {
        router.push("/chat/workspace");
      }, 200);
      return true;
    }
    if (uploadedImageUrl) {
      setExiting(true);
      setTimeout(() => {
        router.push("/chat/workspace");
      }, 200);
      return true;
    }
    return false;
  }, [pendingImageUrl, uploadedImageUrl, confirmAndEnterWorkspace, router]);

  const handleSendWithWorkspace = useCallback(
    (text: string) => {
      enterWorkspaceIfNeeded();
      sendMessage(text);
    },
    [enterWorkspaceIfNeeded, sendMessage],
  );

  const handlePhotoUploadedAndClose = useCallback(
    (url: string) => {
      handlePhotoUploaded(url);
      setShowUpload(false);
      setIsUploading(false);
      setJustBecameReady(true);
      window.setTimeout(() => setJustBecameReady(false), 600);
    },
    [handlePhotoUploaded],
  );

  const handleChangePhoto = useCallback(() => {
    handleRetake();
    setShowUpload(true);
    setIsUploading(false);
    requestAnimationFrame(() => {
      uploadSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [handleRetake]);

  const openUpload = () => {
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
      <nav
        className={`start-page-nav w-full max-w-lg mx-auto shrink-0 ${
          photoReady ? "start-page-nav--compact px-4" : "px-4 pt-4 pb-1"
        }`}
      >
        <Link
          href="/"
          className="font-display text-xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
        >
          Mira
        </Link>
      </nav>

      <div
        className={`flex-1 flex flex-col items-center justify-start overflow-y-auto pt-2 pb-8 transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100"
        }`}
      >
        <div
          className={`start-shell flex flex-col items-center ${
            photoReady ? "start-shell--ready gap-3" : "gap-4"
          }`}
        >
          <header
            className={`text-center space-y-1 ${photoReady ? "start-header--compact" : ""}`}
          >
            <h1 className="start-title font-display font-semibold text-[var(--text-primary)] tracking-tight">
              Mira
            </h1>
            <p className="start-subtitle text-[var(--accent)]">
              Your AI beauty stylist
            </p>
            <p className="start-body text-[var(--text-secondary)] max-w-md mx-auto">
              Upload a selfie and explore looks together
            </p>
          </header>

          <div
            className={`start-upload-card ${
              photoReady ? "start-upload-card--ready" : ""
            }`}
          >
            <div
              ref={uploadSectionRef}
              className={[
                "flex flex-col justify-center",
                photoReady
                  ? "py-0"
                  : showUpload
                    ? "start-upload-slot--picking"
                    : "start-upload-slot--idle",
              ].join(" ")}
            >
              {photoReady && pendingImageUrl ? (
                <SelfiePreviewCard
                  imageUrl={pendingImageUrl}
                  onChangePhoto={handleChangePhoto}
                />
              ) : isUploading && showUpload ? (
                <p className="start-upload-analyzing">Mira is analyzing your photo…</p>
              ) : showUpload ? (
                <PhotoUpload
                  key={sessionId}
                  variant="start"
                  onUpload={handlePhotoUploadedAndClose}
                  onUploadingChange={setIsUploading}
                  compact
                  hideInlinePreview
                />
              ) : (
                <button
                  type="button"
                  onClick={openUpload}
                  className="btn-primary start-cta-pulse w-full justify-center"
                >
                  Start with a selfie
                </button>
              )}
            </div>
          </div>

          {photoReady && (
            <div
              className="start-post-upload"
              data-animate={justBecameReady ? "enter-ready" : undefined}
            >
              <p className="start-ready-line">✨ Ready to explore your look</p>
              <div className="start-chips">
                {SUGGESTED_PROMPT_CHIPS.map(({ label, send }) => (
                  <button
                    key={send}
                    type="button"
                    onClick={() => handleSendWithWorkspace(send)}
                    disabled={isStreaming}
                    className="start-chip"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <ChatInput
                onSend={handleSendWithWorkspace}
                isStreaming={isStreaming}
                requireImage={false}
                placeholder="Ask Mira about makeup, outfits, or hairstyles…"
                variant="start"
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
