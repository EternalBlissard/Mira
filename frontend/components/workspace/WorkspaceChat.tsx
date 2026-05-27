"use client";

import ChatMessages from "@/components/ChatMessages";
import ChatInput from "@/components/ChatInput";
import { SUGGESTED_PROMPTS } from "@/contexts/ChatSessionContext";
import type { Message, SavedItem, TryOnResult } from "@/lib/types";

interface Props {
  imageUrl: string | null;
  messages: Message[];
  isStreaming: boolean;
  hasTransforms: boolean;
  tryOnResults: TryOnResult[];
  sendMessage: (text: string) => void;
  retryLast: () => void;
  onSaveItem: (item: SavedItem) => void;
  scrollToMessageId: string | null;
}

export default function WorkspaceChat({
  imageUrl,
  messages,
  isStreaming,
  hasTransforms,
  tryOnResults,
  sendMessage,
  retryLast,
  onSaveItem,
  scrollToMessageId,
}: Props) {
  const handleTryAnother = (productName: string) => {
    sendMessage(`Try something else instead of ${productName}`);
  };

  const showStarterChips = !hasTransforms;

  return (
    <section className="workspace-panel workspace-panel--center workspace-panel-center min-h-0 flex flex-col overflow-hidden p-0">
      <div className="workspace-chat-hero flex flex-col min-h-0 flex-1">
        <header className="shrink-0 px-4 pt-4 pb-2">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Mira <span className="text-[var(--accent)]">✨</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Your stylist session — explore looks together
          </p>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 scrollbar-thin">
          <ChatMessages
            variant="workspace"
            messages={messages}
            retryLast={retryLast}
            isStreaming={isStreaming}
            emptyMessage={
              imageUrl
                ? "Tell me what vibe you're going for — wedding glam, everyday soft makeup, a new hairstyle…"
                : "Upload a photo to start chatting."
            }
            className="py-2"
            tryOnResults={tryOnResults}
            referenceImageUrl={imageUrl}
            onSaveItem={onSaveItem}
            onTryAnother={handleTryAnother}
            onRefine={sendMessage}
            scrollToMessageId={scrollToMessageId}
          />
        </div>

        <div className="workspace-composer shrink-0">
          {showStarterChips && (
            <div className="workspace-composer-chips">
              {SUGGESTED_PROMPTS.slice(0, 4).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={isStreaming || !imageUrl}
                  className="workspace-composer-chip"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          <ChatInput
            onSend={sendMessage}
            isStreaming={isStreaming}
            requireImage
            hasImage={!!imageUrl}
            placeholder={imageUrl ? "Describe your dream look…" : "Upload a photo first"}
            variant="workspace"
          />
        </div>
      </div>
    </section>
  );
}
