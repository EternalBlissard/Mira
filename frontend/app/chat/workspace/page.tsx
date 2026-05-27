"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import WorkspaceLayout from "@/components/WorkspaceLayout";
import { useChatSession } from "@/contexts/ChatSessionContext";

export default function ChatWorkspacePage() {
  const router = useRouter();
  const { uploadedImageUrl, isRestoring } = useChatSession();

  useEffect(() => {
    if (isRestoring) return;
    if (!uploadedImageUrl) {
      router.replace("/chat/start");
    }
  }, [uploadedImageUrl, isRestoring, router]);

  if (!uploadedImageUrl && !isRestoring) {
    return null;
  }

  return <WorkspaceLayout />;
}
