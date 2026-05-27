"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useChat } from "@/hooks/useChat";
import { formatUndertone } from "@/lib/beautyProfile";
import type { BeautyProfile, SavedItem, TryOnResult } from "@/lib/types";
import { toast } from "sonner";

export const MIRA_ENTERING_WORKSPACE_KEY = "mira_entering_workspace";

export const SUGGESTED_PROMPTS = [
  "Give me a wedding look",
  "Try soft glam makeup",
  "Show curtain bangs",
  "Recommend colors for my skin tone",
] as const;

/** Short chip labels on start screen; `send` is the message payload. */
export const SUGGESTED_PROMPT_CHIPS: { label: string; send: (typeof SUGGESTED_PROMPTS)[number] }[] = [
  { label: "wedding glam", send: "Give me a wedding look" },
  { label: "soft glam", send: "Try soft glam makeup" },
  { label: "curtain bangs", send: "Show curtain bangs" },
  { label: "colors for my skin", send: "Recommend colors for my skin tone" },
];

interface ChatSessionContextValue {
  pendingImageUrl: string | null;
  uploadedImageUrl: string | null;
  savedItems: SavedItem[];
  tryOnResults: TryOnResult[];
  hasConfirmedPhoto: boolean;
  hasTransforms: boolean;
  hasSavedLooks: boolean;
  messages: ReturnType<typeof useChat>["messages"];
  isStreaming: boolean;
  isRestoring: boolean;
  sendMessage: ReturnType<typeof useChat>["sendMessage"];
  error: string | null;
  retryLast: () => void;
  resetSession: () => void;
  sessionId: string;
  handleSaveItem: (item: SavedItem) => void;
  toggleFavorite: (itemId: string) => void;
  removeSavedItem: (itemId: string) => void;
  handlePhotoUploaded: (url: string) => void;
  handlePhotoReplace: (url: string) => void;
  handleConfirm: () => void;
  handleRetake: () => void;
  handleNewSession: () => void;
  confirmAndEnterWorkspace: () => void;
  beautyProfile: BeautyProfile | null;
  isAnalyzingProfile: boolean;
}

const ChatSessionContext = createContext<ChatSessionContextValue | null>(null);

export function ChatSessionProvider({ children }: { children: ReactNode }) {
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [tryOnResults, setTryOnResults] = useState<TryOnResult[]>([]);
  const [beautyProfile, setBeautyProfile] = useState<BeautyProfile | null>(null);

  const handleSaveItem = useCallback(
    (item: SavedItem) => {
      const undertone = formatUndertone(beautyProfile);
      const enriched: SavedItem = {
        ...item,
        savedAt: item.savedAt ?? Date.now(),
        tags: item.tags ?? (undertone ? [undertone] : undefined),
      };
      setSavedItems((prev) =>
        prev.some((i) => i.id === enriched.id) ? prev : [...prev, enriched],
      );
    },
    [beautyProfile],
  );

  const toggleFavorite = useCallback((itemId: string) => {
    setSavedItems((prev) =>
      prev.map((i) =>
        i.id === itemId ? { ...i, isFavorite: !i.isFavorite } : i,
      ),
    );
  }, []);

  const removeSavedItem = useCallback((itemId: string) => {
    setSavedItems((prev) => prev.filter((i) => i.id !== itemId));
  }, []);

  const handleSessionRestored = useCallback(
    (data: {
      userImageUrl: string;
      tryOnResults: TryOnResult[];
      savedItems: SavedItem[];
      beautyProfile: BeautyProfile | null;
    }) => {
      if (data.userImageUrl) {
        setPendingImageUrl(data.userImageUrl);
        setUploadedImageUrl(data.userImageUrl);
      }
      if (data.tryOnResults.length > 0) {
        setTryOnResults(data.tryOnResults);
      }
      if (data.savedItems.length > 0) {
        setSavedItems(data.savedItems);
      }
      if (data.beautyProfile) {
        setBeautyProfile(data.beautyProfile);
      }
    },
    [],
  );

  const handleBeautyProfileUpdated = useCallback((profile: BeautyProfile | null) => {
    if (profile) setBeautyProfile(profile);
  }, []);

  const {
    messages,
    isStreaming,
    isRestoring,
    sendMessage,
    error,
    retryLast,
    resetSession,
    sessionId,
  } = useChat(
    uploadedImageUrl ?? pendingImageUrl,
    (result) => {
      setTryOnResults((prev) => [...prev, result]);
    },
    handleSaveItem,
    handleSessionRestored,
    handleBeautyProfileUpdated,
  );

  const isAnalyzingProfile =
    !!uploadedImageUrl &&
    !beautyProfile &&
    (isStreaming ||
      messages.some((m) => m.toolStatus === "analyze_beauty_profile"));

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const handleConfirm = useCallback(() => {
    if (pendingImageUrl) setUploadedImageUrl(pendingImageUrl);
  }, [pendingImageUrl]);

  const confirmAndEnterWorkspace = useCallback(() => {
    if (!pendingImageUrl) return;
    setUploadedImageUrl(pendingImageUrl);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(MIRA_ENTERING_WORKSPACE_KEY, "1");
    }
  }, [pendingImageUrl]);

  const handleRetake = useCallback(() => {
    setPendingImageUrl(null);
    setUploadedImageUrl(null);
    setBeautyProfile(null);
  }, []);

  const handlePhotoUploaded = useCallback((url: string) => {
    setUploadedImageUrl(null);
    setPendingImageUrl(url);
  }, []);

  const handlePhotoReplace = useCallback((url: string) => {
    setPendingImageUrl(url);
    setUploadedImageUrl(url);
    setBeautyProfile(null);
  }, []);

  const handleNewSession = useCallback(() => {
    resetSession();
    setPendingImageUrl(null);
    setUploadedImageUrl(null);
    setSavedItems([]);
    setTryOnResults([]);
    setBeautyProfile(null);
  }, [resetSession]);

  const value = useMemo<ChatSessionContextValue>(
    () => ({
      pendingImageUrl,
      uploadedImageUrl,
      savedItems,
      tryOnResults,
      hasConfirmedPhoto: !!uploadedImageUrl,
      hasTransforms: tryOnResults.length > 0,
      hasSavedLooks: savedItems.length > 0,
      messages,
      isStreaming,
      isRestoring,
      sendMessage,
      error,
      retryLast,
      resetSession,
      sessionId,
      handleSaveItem,
      toggleFavorite,
      removeSavedItem,
      handlePhotoUploaded,
      handlePhotoReplace,
      handleConfirm,
      handleRetake,
      handleNewSession,
      confirmAndEnterWorkspace,
      beautyProfile,
      isAnalyzingProfile,
    }),
    [
      pendingImageUrl,
      uploadedImageUrl,
      savedItems,
      tryOnResults,
      messages,
      isStreaming,
      isRestoring,
      sendMessage,
      error,
      retryLast,
      resetSession,
      sessionId,
      handleSaveItem,
      toggleFavorite,
      removeSavedItem,
      handlePhotoUploaded,
      handlePhotoReplace,
      handleConfirm,
      handleRetake,
      handleNewSession,
      confirmAndEnterWorkspace,
      beautyProfile,
      isAnalyzingProfile,
    ],
  );

  return (
    <ChatSessionContext.Provider value={value}>
      {children}
    </ChatSessionContext.Provider>
  );
}

export function useChatSession(): ChatSessionContextValue {
  const ctx = useContext(ChatSessionContext);
  if (!ctx) {
    throw new Error("useChatSession must be used within ChatSessionProvider");
  }
  return ctx;
}
