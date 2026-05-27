import type { TryOnResult } from "@/lib/types";

export function findTryOnForImage(
  imageUrl: string,
  results: TryOnResult[],
): TryOnResult | undefined {
  return results.find(
    (r) =>
      r.afterUrl === imageUrl ||
      imageUrl.includes(r.afterUrl) ||
      r.afterUrl.includes(imageUrl),
  );
}
