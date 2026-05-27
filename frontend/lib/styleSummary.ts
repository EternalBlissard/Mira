import type { SavedItem } from "@/lib/types";

export function buildStyleSummary(item: SavedItem): string | null {
  const parts: string[] = [];
  if (item.productName && item.productName !== "Your look") {
    parts.push(item.productName);
  }
  if (item.tags?.length) {
    for (const tag of item.tags) {
      if (!parts.some((p) => p.toLowerCase() === tag.toLowerCase())) {
        parts.push(tag);
      }
    }
  }
  if (parts.length === 0) return null;
  return parts.join(" · ");
}
