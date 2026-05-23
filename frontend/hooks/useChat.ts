import { useCallback, useRef, useState } from "react";
import type { Message, TryOnResult, SavedItem } from "@/lib/types";


const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function useChat(imageUrl: string | null, onTryOnResult?: (result: TryOnResult) => void,
onLookCardAdd?: (item: SavedItem) => void,){
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionId = useRef(crypto.randomUUID());
  const onTryOnResultRef = useRef(onTryOnResult);
  onTryOnResultRef.current = onTryOnResult;
  const onLookCardAddRef = useRef(onLookCardAdd);
  onLookCardAddRef.current = onLookCardAdd;

  const lastUserText = useRef<string>("");
  const lastTryOnUrl = useRef<string>("");

  const sendMessage = useCallback(async (text: string) => {
      if (!text.trim() || isStreaming) return;
      lastUserText.current = text;   // track for retries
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
                      : m
                  )
                );
              } else if (currentEventType === "tool_start") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, toolStatus: payload.tool }
                      : m
                  )
                );
              } else if (currentEventType === "tool_end") {
                console.log("tool_end:", payload.tool, "image_url:", payload.image_url);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, toolStatus: undefined } : m
                  )
                );
                // in useChat.ts tool_end handler:
                if (payload.tool === "add_to_look_card") {
                  try {
                      const item = JSON.parse(payload.result);
                      const imgUrl = lastTryOnUrl.current || item.item?.image_url || "";
                      const name = item.item?.metadata?.name
                        ?? `${payload.makeup_type ?? "Makeup"} ${payload.color ?? ""}`.trim();
                      onLookCardAddRef.current?.({
                          id: crypto.randomUUID(),
                          imageUrl: imgUrl,
                          productName: name,
                          price: item.item?.metadata?.price,
                      });
                  } catch { /* ignore parse errors */ }
                }
                else if (
                  (payload.tool === "try_on_makeup" || payload.tool === "try_on_clothes" || payload.tool === "try_on_hairstyle")
                  && payload.image_url
                ) {
                    lastTryOnUrl.current = payload.image_url;
                    const name = payload.tool === "try_on_makeup"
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
                        : m
                  )
                );
              } 
            }else if (currentEventType === "done") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, isStreaming: false } : m
                  )
                );
                setIsStreaming(false);
            }else if (currentEventType === "error") {
              const msg = payload.message ?? "Mira hit an error.";
              setError(msg);
              setMessages((prev) =>
                prev.map((m) =>
                    m.id === assistantId
                        ? { ...m, content: msg, isStreaming: false, isError: true }
                        : m
                )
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
      
        setError(msg);   // page.tsx will toast this
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: msg, isStreaming: false, isError: true }
              : m
          )
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [imageUrl, isStreaming, onTryOnResult, onLookCardAdd]
  );

  const retryLast = useCallback(() => {
    if (lastUserText.current) {
      // remove the failed assistant bubble before retrying
      setMessages((prev) => prev.filter((m) => !m.isError));
      sendMessage(lastUserText.current);
    }
  }, [sendMessage]);
  
  return { messages, isStreaming, error, sendMessage, retryLast, sessionId: sessionId.current };
}



