import type { Message, TryOnResult } from "@/lib/types";

const MAX_TAGS = 3;
const MAX_LABEL_LEN = 22;

const INTENT_RULES: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(wedding|bridal|bride)\b/i, label: "Bridal look" },
  { pattern: /\b(saree|drape|ethnic|lehenga)\b/i, label: "Ethnic drape" },
  { pattern: /\b(outfit|dress|clothes|wear|styling)\b/i, label: "Outfit styling" },
  { pattern: /\b(hair|bangs|hairstyle|curl|bob)\b/i, label: "Hairstyle" },
  { pattern: /\b(glam|makeup|lip|eyeshadow|blush)\b/i, label: "Soft glam" },
  { pattern: /\b(skin\s*tone|color|palette|undertone)\b/i, label: "Color palette" },
  { pattern: /\b(natural|everyday|soft)\b/i, label: "Natural look" },
  { pattern: /\b(silver|gold|jewelry)\b/i, label: "Accessories" },
];

function titleCaseShort(words: string[]): string {
  const phrase = words
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
  if (phrase.length <= MAX_LABEL_LEN) return phrase;
  return `${phrase.slice(0, MAX_LABEL_LEN - 1)}…`;
}

export function extractIntentLabel(text: string): string {
  const normalized = text.trim();
  if (!normalized) return "";

  for (const { pattern, label } of INTENT_RULES) {
    if (pattern.test(normalized)) return label;
  }

  const words = normalized
    .replace(/[^\w\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !/^(the|and|for|with|can|you|show|try|give|me|my|a|an)$/i.test(w));

  if (words.length === 0) {
    const fallback = normalized.slice(0, MAX_LABEL_LEN);
    return fallback.length < normalized.length ? `${fallback}…` : fallback;
  }

  return titleCaseShort(words);
}

export function deriveExploringTags(
  messages: Message[],
  tryOnResults: TryOnResult[],
): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  const add = (raw: string) => {
    const tag = extractIntentLabel(raw);
    if (!tag) return;
    const key = tag.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    tags.push(tag);
  };

  const userPrompts = messages
    .filter((m) => m.role === "user" && m.content.trim())
    .slice(-3);

  for (const m of userPrompts) {
    add(m.content);
    if (tags.length >= MAX_TAGS) return tags;
  }

  for (const t of tryOnResults.slice(-3).reverse()) {
    add(t.productName);
    if (tags.length >= MAX_TAGS) return tags;
  }

  return tags;
}
