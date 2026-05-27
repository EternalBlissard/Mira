"use client";

import ChatMessages from "./ChatMessages";
import ChatInput from "./ChatInput";
import type { Message } from "@/lib/types";

interface Props {
  imageUrl: string | null;
  messages: Message[];
  isStreaming: boolean;
  sendMessage: (text: string) => void;
  retryLast: () => void;
}

export default function ChatUI({
  imageUrl,
  messages,
  isStreaming,
  sendMessage,
  retryLast,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      <ChatMessages
        messages={messages}
        retryLast={retryLast}
        emptyMessage={
          imageUrl
            ? "Ask Mira anything about your look."
            : "Upload a photo to start chatting."
        }
        className="flex-1 px-4 py-4"
      />
      <ChatInput
        onSend={sendMessage}
        isStreaming={isStreaming}
        requireImage
        hasImage={!!imageUrl}
        placeholder={imageUrl ? "Ask Mira…" : "Upload a photo first"}
      />
    </div>
  );
}
