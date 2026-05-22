"use client";
const LABELS: Record<string, string> = {
    virtual_tryon:  "Trying on outfit…",
    analyze_photo:  "Analysing your look…",
    search_products:"Searching products…",
  };
  
  export default function ToolStatusBadge({ tool }: { tool: string }) {
    const isSlowTool = tool === "virtual_tryon";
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
        {isSlowTool && (
          <p className="text-[10px] text-gray-400">This usually takes 10–30 seconds</p>
        )}
      </div>
    );
  }