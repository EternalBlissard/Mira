const SUGGESTIONS = [
  { label: "Warmer tones", prompt: "Try warmer tones on this look" },
  { label: "Softer glam", prompt: "Make it softer and more natural" },
  { label: "Bolder lip", prompt: "Try a bolder lip with this look" },
] as const;

interface Props {
  onRefine: (prompt: string) => void;
  disabled?: boolean;
}

export default function TransformationSuggestions({ onRefine, disabled }: Props) {
  return (
    <div className="transformation-suggestions mt-2 w-full max-w-[min(720px,100%)]">
      <p className="transformation-suggestions-label">Suggestions</p>
      <ul className="transformation-suggestions-list">
        {SUGGESTIONS.map(({ label, prompt }) => (
          <li key={label}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRefine(prompt)}
              className="transformation-suggestion-chip"
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
