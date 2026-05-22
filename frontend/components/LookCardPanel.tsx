import type { SavedItem } from "@/lib/types";

interface Props {
  items: SavedItem[];
}

export default function LookCardPanel({ items }: Props) {
  return (
    <div className="p-4">
      <h2 className="font-semibold text-sm mb-3">
        Your Look Card{" "}
        {items.length > 0 && (
          <span className="bg-[var(--accent)] text-white text-xs rounded-full px-2 py-0.5 ml-1">
            {items.length}
          </span>
        )}
      </h2>
      {items.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          Items you love will appear here
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex gap-2 items-center">
              <img src={item.imageUrl} alt="" className="w-10 h-10 rounded object-cover" />
              <div>
                <p className="text-sm font-medium">{item.productName}</p>
                {item.price && <p className="text-xs text-[var(--text-secondary)]">${item.price}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}