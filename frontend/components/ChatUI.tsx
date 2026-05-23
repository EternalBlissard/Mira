"use client";

import { useEffect, useRef, useState } from "react";
import type { SavedItem, Message } from "@/lib/types";
import ToolStatusBadge from "./ToolStatusBadge";
import ReactMarkdown from 'react-markdown';
interface Props {
    imageUrl: string | null;
    onSaveItem: (item: SavedItem) => void;
    messages: Message[];
    isStreaming: boolean;
    sendMessage: (text: string) => void;
    retryLast: () => void;   // ← add
  }
  
  export default function ChatUI({ imageUrl, onSaveItem, messages, isStreaming, sendMessage, retryLast }: Props) {
    // remove the useChat() call that's currently here {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage(input.trim());
    setInput("");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Scrollable message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-sm text-[var(--text-secondary)] mt-8">
            {imageUrl ? "Ask Mira anything about your look." : "Upload a photo to start chatting."}
          </p>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={[
                "max-w-[75%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap overflow-hidden",
                msg.role === "user"
                  ? "bg-[var(--accent)] text-white rounded-br-sm"
                  : "bg-white border border-[var(--border)] text-gray-900 rounded-bl-sm",
              ].join(" ")}
            >
              {/* {msg.toolStatus && (
                <p className="text-xs opacity-60 italic mb-1 animate-pulse">
                  {msg.toolStatus}
                </p>
              )} */}
              {msg.toolStatus && <ToolStatusBadge tool={msg.toolStatus} />}
              <ReactMarkdown>{msg.content}</ReactMarkdown>
              {msg.images?.map((url, i) => (
                  <img key={i} src={url} alt="try-on result" className="mt-2 rounded-lg max-w-full" />
              ))}
              {msg.isError && (
                <button
                  onClick={retryLast}
                  className="mt-2 text-xs text-[var(--accent)] underline block hover:opacity-80"
                >
                  Retry
                </button>
              )}
              {msg.isStreaming && (
                <span className="inline-block w-1.5 h-3.5 bg-current opacity-70 animate-pulse ml-0.5 align-middle" />
              )}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="border-t border-[var(--border)] px-4 py-3 flex gap-2 bg-white">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder={imageUrl ? "Ask Mira…" : "Upload a photo first"}
          disabled={!imageUrl || isStreaming}
          className="flex-1 rounded-full border border-[var(--border)] px-4 py-2 text-sm outline-none focus:border-[var(--accent)] disabled:opacity-50"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || !imageUrl || isStreaming}
          className="rounded-full bg-[var(--accent)] text-white px-4 py-2 text-sm font-medium disabled:opacity-40 hover:opacity-90 transition-opacity"
        >
          Send
        </button>
      </div>
    </div>
  );
}
