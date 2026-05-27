export function formatSavedAgo(savedAt?: number): string | null {
  if (!savedAt) return null;
  const seconds = Math.floor((Date.now() - savedAt) / 1000);
  if (seconds < 60) return "Saved just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Saved ${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Saved ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `Saved ${days} day${days === 1 ? "" : "s"} ago`;
}
