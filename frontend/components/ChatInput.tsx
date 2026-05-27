"use client";

import { useState } from "react";

interface Props {
  onSend: (text: string) => void;
  isStreaming: boolean;
  requireImage?: boolean;
  hasImage?: boolean;
  placeholder?: string;
  variant?: "default" | "start" | "workspace";
  className?: string;
}

export default function ChatInput({
  onSend,
  isStreaming,
  requireImage = false,
  hasImage = false,
  placeholder = "Ask Mira…",
  variant = "default",
  className = "",
}: Props) {
  const [input, setInput] = useState("");

  const imageBlocked = requireImage && !hasImage;
  const canSend = input.trim() && !isStreaming && !imageBlocked;

  const handleSend = () => {
    if (!canSend) return;
    onSend(input.trim());
    setInput("");
  };

  if (variant === "start") {
    return (
      <div className={`start-composer ${className}`.trim()}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder={placeholder}
          disabled={isStreaming || imageBlocked}
          className="start-composer-input"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          className="start-composer-send"
        >
          Send
        </button>
      </div>
    );
  }

  const wrapperClass =
    variant === "workspace"
      ? `workspace-composer-input flex gap-2 ${className}`.trim()
      : `border-t border-[var(--border)] px-4 py-3 flex gap-2 bg-white ${className}`.trim();

  return (
    <div className={wrapperClass}>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
        placeholder={placeholder}
        disabled={isStreaming || imageBlocked}
        className="flex-1 rounded-full border border-[var(--border)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)] disabled:opacity-50 bg-white/90"
      />
      <button
        type="button"
        onClick={handleSend}
        disabled={!canSend}
        className="rounded-full bg-[var(--accent)] text-white px-4 py-2.5 text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-opacity shrink-0"
      >
        Send
      </button>
    </div>
  );
}
