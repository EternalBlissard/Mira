"use client";

import { useMemo, useState } from "react";
import PhotoUpload from "@/components/PhotoUpload";
import ExploringList from "@/components/workspace/ExploringList";
import { deriveExploringTags } from "@/lib/exploringTags";
import { truncateCrumb } from "@/lib/crumbLabel";
import { deriveSessionTitle } from "@/lib/sessionTitle";
import type { Message, TryOnResult } from "@/lib/types";

interface Props {
  uploadedImageUrl: string | null;
  sessionId: string;
  messages: Message[];
  tryOnResults: TryOnResult[];
  onNewSession: () => void;
  onPhotoReplace: (url: string) => void;
  onRetake: () => void;
  onScrollToMessage: (id: string) => void;
}

export default function WorkspaceSidebar({
  uploadedImageUrl,
  sessionId,
  messages,
  tryOnResults,
  onNewSession,
  onPhotoReplace,
  onRetake,
  onScrollToMessage,
}: Props) {
  const [showUploadModal, setShowUploadModal] = useState(false);

  const historyItems = messages.filter((m) => m.role === "user" && m.content.trim());
  const sessionTitle = deriveSessionTitle(messages);
  const exploringTags = useMemo(
    () => deriveExploringTags(messages, tryOnResults),
    [messages, tryOnResults],
  );

  return (
    <aside className="workspace-panel workspace-panel--sidebar workspace-panel-left">
      <div className="flex items-start justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Conversation
          </p>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] line-clamp-2 mt-0.5">
            {sessionTitle}
          </h2>
        </div>
        <button
          type="button"
          onClick={onNewSession}
          className="shrink-0 text-[10px] px-2 py-0.5 rounded-full border border-[var(--border)]/50 text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
          title="Start a new session"
        >
          + New
        </button>
      </div>

      <ExploringList tags={exploringTags} />

      <div className="shrink-0 flex flex-col items-start gap-1.5">
        <div className="w-full max-w-[100px] rounded-xl overflow-hidden bg-[var(--surface-tint)]/80 border border-[var(--border)]/25">
          {uploadedImageUrl ? (
            <img
              src={uploadedImageUrl}
              alt="Your selfie"
              className="w-full h-auto max-h-24 object-contain object-center"
            />
          ) : (
            <div className="w-full aspect-square max-h-24 flex items-center justify-center text-sm text-[var(--text-muted)]">
              ?
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowUploadModal(true)}
          className="text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
        >
          Change photo
        </button>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
        <p className="text-[10px] font-normal text-[var(--text-muted)] shrink-0">
          In this chat
        </p>
        <ul className="flex-1 overflow-y-auto space-y-1 scrollbar-thin pr-0.5">
          {historyItems.length === 0 ? (
            <li className="text-[10px] text-[var(--text-muted)] py-2 leading-relaxed">
              Your prompts will show here
            </li>
          ) : (
            historyItems.map((msg) => (
              <li key={msg.id}>
                <button
                  type="button"
                  onClick={() => onScrollToMessage(msg.id)}
                  className="session-crumb w-full text-left"
                  title={msg.content}
                >
                  {truncateCrumb(msg.content)}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Change photo"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Change photo</h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-lg leading-none"
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <PhotoUpload
              key={`${sessionId}-modal`}
              compact
              onUpload={(url) => {
                onPhotoReplace(url);
                setShowUploadModal(false);
              }}
            />
            <button
              type="button"
              onClick={() => {
                onRetake();
                setShowUploadModal(false);
              }}
              className="text-xs text-[var(--text-secondary)] underline"
            >
              Remove photo
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
