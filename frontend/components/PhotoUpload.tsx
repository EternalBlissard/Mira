"use client";

interface Props {
  onUpload: (url: string) => void;
}

export default function PhotoUpload({ onUpload }: Props) {
  return (
    <div className="border-2 border-dashed border-[var(--border)] rounded-lg p-6 text-center text-sm text-[var(--text-secondary)] cursor-pointer hover:border-[var(--accent)] transition-colors">
      Drop photo here or click to upload
    </div>
  );
}