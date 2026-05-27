import type { Message } from "@/lib/types";

const MAX_LEN = 32;
const FALLBACK = "Styling session";

export function deriveSessionTitle(messages: Message[]): string {
  const first = messages.find((m) => m.role === "user" && m.content.trim());
  if (!first) return FALLBACK;
  const text = first.content.trim();
  if (text.length <= MAX_LEN) return text;
  return `${text.slice(0, MAX_LEN - 1)}…`;
}
