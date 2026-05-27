"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import MiraStartScreen from "@/components/MiraStartScreen";
import { useChatSession } from "@/contexts/ChatSessionContext";

export default function ChatStartPage() {
  const router = useRouter();
  const { uploadedImageUrl, messages, isRestoring } = useChatSession();

  useEffect(() => {
    if (isRestoring) return;
    if (uploadedImageUrl && messages.length > 0) {
      router.replace("/chat/workspace");
    }
  }, [uploadedImageUrl, messages.length, isRestoring, router]);

  return <MiraStartScreen />;
}
