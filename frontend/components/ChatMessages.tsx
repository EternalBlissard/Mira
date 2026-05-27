"use client";

import { useEffect, useRef } from "react";
import type { Message, SavedItem, TryOnResult } from "@/lib/types";
import ToolStatusBadge from "./ToolStatusBadge";
import TransformationCard from "./workspace/TransformationCard";
import TransformationSuggestions from "./workspace/TransformationSuggestions";
import ReactMarkdown from "react-markdown";

interface Props {
  messages: Message[];
  retryLast: () => void;
  emptyMessage?: string;
  className?: string;
  maxBubbleWidth?: string;
  variant?: "compact" | "workspace";
  tryOnResults?: TryOnResult[];
  referenceImageUrl?: string | null;
  onSaveItem?: (item: SavedItem) => void;
  onTryAnother?: (productName: string) => void;
  onRefine?: (prompt: string) => void;
  scrollToMessageId?: string | null;
  onMessageRef?: (id: string, el: HTMLDivElement | null) => void;
  isStreaming?: boolean;
}

export default function ChatMessages({
  messages,
  retryLast,
  emptyMessage,
  className = "",
  maxBubbleWidth = "75%",
  variant = "compact",
  tryOnResults = [],
  referenceImageUrl = null,
  onSaveItem,
  onTryAnother,
  onRefine,
  scrollToMessageId,
  onMessageRef,
  isStreaming = false,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const isWorkspace = variant === "workspace";
  const assistantMaxWidth = isWorkspace ? "min(720px, 92%)" : maxBubbleWidth;
  const userMaxWidth = isWorkspace ? "min(480px, 75%)" : maxBubbleWidth;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!scrollToMessageId) return;
    const el = document.querySelector(`[data-message-id="${scrollToMessageId}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [scrollToMessageId]);

  return (
    <div className={`space-y-4 ${className}`}>
      {messages.length === 0 && emptyMessage && (
        <p className="text-center text-sm text-[var(--text-secondary)] mt-4">
          {emptyMessage}
        </p>
      )}

      {messages.map((msg) => {
        const isUser = msg.role === "user";
        const transformImages =
          !isUser && (msg.images?.length ?? 0) > 0 && isWorkspace;
        const showTextBubble =
          !isUser &&
          isWorkspace &&
          (msg.content || msg.toolStatus || (msg.isStreaming && !transformImages));
        const showCompactBubble = !isWorkspace || isUser;

        return (
          <div
            key={msg.id}
            data-message-id={msg.id}
            ref={(el) => onMessageRef?.(msg.id, el)}
            className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
          >
            {!isUser && isWorkspace && (
              <span className="text-xs font-medium text-[var(--accent)] ml-1">
                Mira
              </span>
            )}

            {(showCompactBubble || showTextBubble) && (
              <div
                className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  style={{ maxWidth: isUser ? userMaxWidth : assistantMaxWidth }}
                  className={[
                    "rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap overflow-hidden",
                    isUser
                      ? "workspace-bubble-user rounded-br-md"
                      : isWorkspace
                        ? "workspace-bubble-assistant rounded-bl-md"
                        : "bg-white border border-[var(--border)] text-gray-900 rounded-bl-sm shadow-sm",
                  ].join(" ")}
                >
                  {msg.toolStatus && <ToolStatusBadge tool={msg.toolStatus} />}
                  {msg.content ? (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  ) : null}

                  {!isWorkspace &&
                    msg.images?.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt="try-on result"
                        className="mt-2 rounded-lg max-w-[200px] max-h-64 object-contain"
                      />
                    ))}

                  {msg.isError && (
                    <button
                      type="button"
                      onClick={retryLast}
                      className="mt-2 text-xs text-[var(--accent)] underline block hover:opacity-80"
                    >
                      Retry
                    </button>
                  )}
                  {msg.isStreaming && !msg.content && !transformImages && (
                    <span className="inline-block w-1.5 h-3.5 bg-current opacity-70 animate-pulse ml-0.5 align-middle" />
                  )}
                  {msg.isStreaming && msg.content && (
                    <span className="inline-block w-1.5 h-3.5 bg-current opacity-70 animate-pulse ml-0.5 align-middle" />
                  )}
                </div>
              </div>
            )}

            {transformImages &&
              onSaveItem &&
              onTryAnother &&
              msg.images!.map((url, i) => (
                <div key={`${msg.id}-${i}`} className="w-full flex flex-col items-start">
                  <TransformationCard
                    afterUrl={url}
                    beforeUrl={referenceImageUrl ?? ""}
                    tryOnResults={tryOnResults}
                    onSaveItem={onSaveItem}
                    onTryAnother={onTryAnother}
                  />
                  {onRefine && i === msg.images!.length - 1 && !msg.isStreaming && (
                    <TransformationSuggestions
                      onRefine={onRefine}
                      disabled={isStreaming}
                    />
                  )}
                </div>
              ))}

            {transformImages && msg.isStreaming && !msg.content && (
              <span className="text-xs text-[var(--text-muted)] ml-1 animate-pulse">
                Creating your look…
              </span>
            )}
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
