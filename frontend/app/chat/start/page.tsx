"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import MiraStartScreen from "@/components/MiraStartScreen";
import { useChatSession } from "@/contexts/ChatSessionContext";

export default function ChatStartPage() {
  const router = useRouter();
  const { uploadedImageUrl, isRestoring } = useChatSession();

  useEffect(() => {
    if (isRestoring) return;
    if (uploadedImageUrl) {
      router.replace("/chat/workspace");
    }
  }, [uploadedImageUrl, isRestoring, router]);

  return <MiraStartScreen />;
}
