export interface Message {
    id: string;
    role: "user" | "assistant";
    content: string;
    images?: string[];
    toolStatus?: string;
    isStreaming?: boolean;
    isError?: boolean;
  }
  
  export interface TryOnResult {
    id: string;
    beforeUrl: string;
    afterUrl: string;
    productName: string;
    productPrice?: number;
  }
  
  export interface SavedItem {
    id: string;
    imageUrl: string;
    productName: string;
    price?: number;
    savedAt?: number;
    tags?: string[];
    isFavorite?: boolean;
  }

  export interface BeautyProfile {
    skin_analysis?: Record<string, unknown>;
    skin_tone?: {
      undertone?: string;
      tone?: string;
      [key: string]: unknown;
    };
    face_analysis?: Record<string, unknown>;
    [key: string]: unknown;
  }
  
  export type SSEEventType =
    | "token"
    | "tool_start"
    | "tool_end"
    | "image"
    | "done"
    | "error";
  
  export interface SSEEvent {
    type: SSEEventType;
    data: string;
  }