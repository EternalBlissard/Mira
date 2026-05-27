"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import WorkspaceSidebar from "@/components/workspace/WorkspaceSidebar";
import WorkspaceChat from "@/components/workspace/WorkspaceChat";
import SavedOutcomePanel from "@/components/workspace/SavedOutcomePanel";
import {
  useChatSession,
  MIRA_ENTERING_WORKSPACE_KEY,
} from "@/contexts/ChatSessionContext";

export default function WorkspaceLayout() {
  const router = useRouter();
  const hasGreetedRef = useRef(false);
  const [scrollToMessageId, setScrollToMessageId] = useState<string | null>(null);
  const [entering, setEntering] = useState(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem(MIRA_ENTERING_WORKSPACE_KEY) === "1";
  });

  const {
    uploadedImageUrl,
    savedItems,
    tryOnResults,
    hasTransforms,
    messages,
    isStreaming,
    isRestoring,
    sendMessage,
    retryLast,
    handleSaveItem,
    toggleFavorite,
    handlePhotoReplace,
    handleRetake,
    handleNewSession,
    sessionId,
  } = useChatSession();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(MIRA_ENTERING_WORKSPACE_KEY) === "1") {
      sessionStorage.removeItem(MIRA_ENTERING_WORKSPACE_KEY);
    }
  }, []);

  useEffect(() => {
    if (
      uploadedImageUrl &&
      messages.length === 0 &&
      !isRestoring &&
      !hasGreetedRef.current
    ) {
      hasGreetedRef.current = true;
      sendMessage("Here's my photo, what do you think?");
    }
  }, [uploadedImageUrl, messages.length, isRestoring, sendMessage]);

  const onNewSession = () => {
    handleNewSession();
    router.push("/chat/start");
  };

  if (isRestoring) {
    return (
      <main className="flex h-screen items-center justify-center workspace-shell">
        <p className="text-sm text-[var(--text-secondary)] animate-pulse">
          Restoring your session…
        </p>
      </main>
    );
  }

  return (
    <main
      className={`workspace-shell workspace-grid ${
        entering ? "workspace-enter" : ""
      }`}
      onAnimationEnd={() => setEntering(false)}
    >
      <WorkspaceSidebar
        uploadedImageUrl={uploadedImageUrl}
        sessionId={sessionId}
        messages={messages}
        tryOnResults={tryOnResults}
        onNewSession={onNewSession}
        onPhotoReplace={handlePhotoReplace}
        onRetake={handleRetake}
        onScrollToMessage={(id) => {
          setScrollToMessageId(null);
          requestAnimationFrame(() => setScrollToMessageId(id));
        }}
      />

      <WorkspaceChat
        imageUrl={uploadedImageUrl}
        messages={messages}
        isStreaming={isStreaming}
        hasTransforms={hasTransforms}
        tryOnResults={tryOnResults}
        sendMessage={sendMessage}
        retryLast={retryLast}
        onSaveItem={handleSaveItem}
        scrollToMessageId={scrollToMessageId}
      />

      <SavedOutcomePanel
        items={savedItems}
        sessionId={sessionId}
        onRemix={(name) => sendMessage(`Remix my ${name} look`)}
        onToggleFavorite={toggleFavorite}
      />
    </main>
  );
}
