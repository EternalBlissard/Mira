"use client";

const LABELS: Record<string, string> = {
  analyze_beauty_profile: "Analysing your look…",
  try_on_makeup: "Trying on makeup…",
  try_on_clothes: "Trying on outfit…",
  try_on_hairstyle: "Trying on hairstyle…",
  search_products: "Searching products…",
  list_templates: "Loading templates…",
  add_to_look_card: "Saving to Look Card…",
  get_look_card: "Loading Look Card…",
};

const SLOW_HINTS: Record<string, string> = {
  analyze_beauty_profile: "This usually takes 20–30 seconds",
  try_on_makeup: "This usually takes 10–30 seconds",
  try_on_clothes: "This usually takes 10–30 seconds",
  try_on_hairstyle: "This usually takes 10–30 seconds",
};

export default function ToolStatusBadge({ tool }: { tool: string }) {
  const slowHint = SLOW_HINTS[tool];
  return (
    <div className="flex flex-col gap-1 mb-2">
      <div className="flex items-center gap-2">
        <span className="flex gap-0.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"
              style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </span>
        <span className="text-xs text-[var(--accent)] font-medium">
          {LABELS[tool] ?? `Running ${tool}…`}
        </span>
      </div>
      {slowHint && (
        <p className="text-[10px] text-gray-400">{slowHint}</p>
      )}
    </div>
  );
}