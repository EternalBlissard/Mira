import { useCallback, useEffect, useRef, useState } from "react";
import type { BeautyProfile, Message, TryOnResult, SavedItem } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const SESSION_KEY = "mira_session_id";

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return crypto.randomUUID();
  const stored = localStorage.getItem(SESSION_KEY);
  if (stored) return stored;
  const id = crypto.randomUUID();
  localStorage.setItem(SESSION_KEY, id);
  return id;
}

export function useChat(
  imageUrl: string | null,
  onTryOnResult?: (result: TryOnResult) => void,
  onLookCardAdd?: (item: SavedItem) => void,
  onSessionRestored?: (data: {
    userImageUrl: string;
    tryOnResults: TryOnResult[];
    savedItems: SavedItem[];
    beautyProfile: BeautyProfile | null;
  }) => void,
  onBeautyProfileUpdated?: (profile: BeautyProfile | null) => void,
) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const sessionId = useRef(getOrCreateSessionId());
  const onTryOnResultRef = useRef(onTryOnResult);
  onTryOnResultRef.current = onTryOnResult;
  const onLookCardAddRef = useRef(onLookCardAdd);
  onLookCardAddRef.current = onLookCardAdd;
  const onSessionRestoredRef = useRef(onSessionRestored);
  onSessionRestoredRef.current = onSessionRestored;
  const onBeautyProfileUpdatedRef = useRef(onBeautyProfileUpdated);
  onBeautyProfileUpdatedRef.current = onBeautyProfileUpdated;

  const lastUserText = useRef<string>("");
  const lastTryOnUrl = useRef<string>("");
  const restoredRef = useRef(false);

  const refreshBeautyProfile = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/session/${sessionId.current}`);
      if (!res.ok) return;
      const data = await res.json();
      const profile = (data.beauty_profile as BeautyProfile) || null;
      onBeautyProfileUpdatedRef.current?.(
        profile && Object.keys(profile).length > 0 ? profile : null,
      );
    } catch {
      /* ignore */
    }
  }, []);

  // Restore session from backend on mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    (async () => {
      try {
        setIsRestoring(true);
        const res = await fetch(`${API_BASE}/api/session/${sessionId.current}`);
        if (!res.ok) return; // 404 = fresh session, nothing to restore

        const data = await res.json();
        const restoredMessages: Message[] = (data.messages || []).map(
          (m: { role: string; content: string; images?: string[] }) => ({
            id: crypto.randomUUID(),
            role: m.role as "user" | "assistant",
            content: m.content,
            images: m.images || [],
          }),
        );

        if (restoredMessages.length > 0) {
          setMessages(restoredMessages);
        }

        const tryOnResults: TryOnResult[] = (data.tryon_results || []).map(
          (t: { image_url: string; makeup_type: string; color: string }) => ({
            id: crypto.randomUUID(),
            beforeUrl: data.user_image_url || "",
            afterUrl: t.image_url,
            productName: t.makeup_type || "Try-On",
          }),
        );

        const savedItems: SavedItem[] = (data.look_card_items || []).map(
          (item: { name: string; image_url: string; price?: number }) => ({
            id: crypto.randomUUID(),
            imageUrl: item.image_url || "",
            productName: item.name || "",
            price: item.price,
          }),
        );

        const beautyProfile =
          data.beauty_profile && Object.keys(data.beauty_profile).length > 0
            ? (data.beauty_profile as BeautyProfile)
            : null;

        onSessionRestoredRef.current?.({
          userImageUrl: data.user_image_url || "",
          tryOnResults,
          savedItems,
          beautyProfile,
        });
        if (beautyProfile) {
          onBeautyProfileUpdatedRef.current?.(beautyProfile);
        }
      } catch {
        // Network error — start fresh
      } finally {
        setIsRestoring(false);
      }
    })();
  }, []);

  const resetSession = useCallback(() => {
    const newId = crypto.randomUUID();
    sessionId.current = newId;
    localStorage.setItem(SESSION_KEY, newId);
    setMessages([]);
    setError(null);
    setIsStreaming(false);
    lastUserText.current = "";
    lastTryOnUrl.current = "";
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming) return;
      lastUserText.current = text;
      setError(null);

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsStreaming(true);

      const assistantId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "", isStreaming: true },
      ]);

      try {
        const res = await fetch(`${API_BASE}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            image_url: imageUrl ?? "",
            session_id: sessionId.current,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let currentEventType = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEventType = line.slice(7).trim();
              continue;
            }
            if (!line.startsWith("data: ")) continue;
            const raw = line.slice(6).trim();
            if (!raw || raw === "[DONE]") continue;

            try {
              const payload = JSON.parse(raw);

              if (currentEventType === "token") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: m.content + (payload.token ?? "") }
                      : m,
                  ),
                );
              } else if (currentEventType === "tool_start") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, toolStatus: payload.tool }
                      : m,
                  ),
                );
              } else if (currentEventType === "tool_end") {
                console.log("tool_end:", payload.tool, "image_url:", payload.image_url);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, toolStatus: undefined } : m,
                  ),
                );
                if (payload.tool === "add_to_look_card") {
                  try {
                    const item = JSON.parse(payload.result);
                    const imgUrl = lastTryOnUrl.current || item.item?.image_url || "";
                    const name =
                      item.item?.metadata?.name ??
                      `${payload.makeup_type ?? "Makeup"} ${payload.color ?? ""}`.trim();
                    onLookCardAddRef.current?.({
                      id: crypto.randomUUID(),
                      imageUrl: imgUrl,
                      productName: name,
                      price: item.item?.metadata?.price,
                    });
                  } catch {
                    /* ignore parse errors */
                  }
                } else if (
                  (payload.tool === "try_on_makeup" ||
                    payload.tool === "try_on_clothes" ||
                    payload.tool === "try_on_hairstyle") &&
                  payload.image_url
                ) {
                  lastTryOnUrl.current = payload.image_url;
                  const name =
                    payload.tool === "try_on_makeup"
                      ? `${payload.makeup_type ?? "Lipstick"} ${payload.color ?? ""}`.trim()
                      : payload.tool === "try_on_clothes"
                        ? "Clothing Try-On"
                        : "Hairstyle Try-On";
                  onTryOnResultRef.current?.({
                    id: crypto.randomUUID(),
                    beforeUrl: imageUrl ?? "",
                    afterUrl: payload.image_url,
                    productName: name,
                  });
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, images: [...(m.images ?? []), payload.image_url] }
                        : m,
                    ),
                  );
                }
              } else if (currentEventType === "done") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, isStreaming: false } : m,
                  ),
                );
                setIsStreaming(false);
                void refreshBeautyProfile();
              } else if (currentEventType === "error") {
                const msg = payload.message ?? "Mira hit an error.";
                setError(msg);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: msg, isStreaming: false, isError: true }
                      : m,
                  ),
                );
              }
            } catch {
              // non-JSON SSE line, skip
            }
            currentEventType = "";
          }
        }
      } catch (err) {
        const isOffline = !navigator.onLine || err instanceof TypeError;
        const msg = isOffline
          ? "Can't reach Mira — check your connection."
          : err instanceof Error && err.message.includes("400")
            ? "Mira couldn't read that photo. Try a clearer selfie."
            : "Something went wrong. Please try again.";

        setError(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: msg, isStreaming: false, isError: true }
              : m,
          ),
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [imageUrl, isStreaming, refreshBeautyProfile],
  );

  const retryLast = useCallback(() => {
    if (lastUserText.current) {
      setMessages((prev) => prev.filter((m) => !m.isError));
      sendMessage(lastUserText.current);
    }
  }, [sendMessage]);

  return {
    messages,
    isStreaming,
    isRestoring,
    error,
    sendMessage,
    retryLast,
    resetSession,
    sessionId: sessionId.current,
  };
}
