"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { uploadPhoto } from "@/lib/api";

interface Props {
  onUpload: (url: string) => void;
  initialPreview?: string;
}

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ACCEPTED = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] };

export default function PhotoUpload({ onUpload, initialPreview }: Props) {
  const [preview, setPreview] = useState<string | null>(initialPreview ?? null);
  const [progress, setProgress] = useState<"idle" | "uploading" | "done" | "error">(
    initialPreview ? "done" : "idle"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onDrop = useCallback(
    async (accepted: File[], rejected: import("react-dropzone").FileRejection[]) => {
      setErrorMsg(null);

      if (rejected.length > 0) {
        const code = rejected[0].errors[0]?.code;
        if (code === "file-too-large") setErrorMsg("Photo must be under 10 MB.");
        else if (code === "file-invalid-type") setErrorMsg("JPG or PNG only.");
        else setErrorMsg("Invalid file.");
        return;
      }

      const file = accepted[0];
      if (!file) return;

      // local preview
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      setProgress("uploading");

      try {
        const { url } = await uploadPhoto(file);
        setProgress("done");
        onUpload(url);
      } catch (err) {
        setProgress("error");
        setErrorMsg(err instanceof Error ? err.message : "Upload failed.");
        setPreview(null);
        URL.revokeObjectURL(objectUrl);
      }
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxSize: MAX_SIZE,
    multiple: false,
    disabled: progress === "uploading",
  });

  return (
    <div className="flex flex-col gap-3">
      <div
        {...getRootProps()}
        className={[
          "border-2 border-dashed rounded-lg p-6 text-center text-sm cursor-pointer transition-colors select-none",
          isDragActive
            ? "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent)]"
            : progress === "error"
            ? "border-red-400 text-red-500"
            : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]",
          progress === "uploading" ? "opacity-60 cursor-wait" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <input {...getInputProps()} />
        {isDragActive ? (
          <p>Drop it!</p>
        ) : progress === "uploading" ? (
          <p className="animate-pulse">Uploading…</p>
        ) : progress === "done" ? (
          <p>
            Photo uploaded.{" "}
            <span className="underline text-[var(--accent)]">Replace?</span>
          </p>
        ) : (
          <p>
            Drop selfie here or{" "}
            <span className="underline text-[var(--accent)]">click to choose</span>
            <br />
            <span className="text-xs opacity-70">JPG / PNG · max 10 MB</span>
          </p>
        )}
      </div>

      {errorMsg && (
        <p className="text-xs text-red-500">{errorMsg}</p>
      )}

{preview && progress !== "error" && (
  <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 self-start">
    <img
      src={preview}
      alt="Preview"
      className="max-w-[250px] max-h-32 object-cover object-top"
    />
  </div>
)}
    </div>
  );
}