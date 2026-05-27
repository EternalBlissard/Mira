"use client";

import { ChatSessionProvider } from "@/contexts/ChatSessionContext";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <ChatSessionProvider>{children}</ChatSessionProvider>;
}
