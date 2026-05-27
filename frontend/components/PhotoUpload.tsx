"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import Webcam from "react-webcam";
import { uploadPhoto } from "@/lib/api";

interface Props {
  onUpload: (url: string) => void;
  initialPreview?: string;
  /** Smaller dropzone styling for start screen / sidebar */
  compact?: boolean;
  /** Hide thumbnail below dropzone (start screen uses SelfiePreviewCard) */
  hideInlinePreview?: boolean;
  /** Start-screen soft picker styling */
  variant?: "default" | "start";
  onUploadingChange?: (uploading: boolean) => void;
}

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] };

function dataURLtoFile(dataUrl: string, filename: string): File {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const binary = atob(data);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

export default function PhotoUpload({
  onUpload,
  initialPreview,
  compact = false,
  hideInlinePreview = false,
  variant = "default",
  onUploadingChange,
}: Props) {
  const isStart = variant === "start";
  const [mode, setMode] = useState<"file" | "camera">("file");
  const [preview, setPreview] = useState<string | null>(initialPreview ?? null);
  const [progress, setProgress] = useState<"idle" | "uploading" | "done" | "error">(
    initialPreview ? "done" : "idle"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const webcamRef = useRef<Webcam>(null);

  useEffect(() => {
    onUploadingChange?.(progress === "uploading");
  }, [progress, onUploadingChange]);

  const handleUpload = useCallback(
    async (file: File) => {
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
      handleUpload(file);
    },
    [handleUpload]
  );

  const capturePhoto = useCallback(() => {
    const screenshot = webcamRef.current?.getScreenshot();
    if (!screenshot) {
      setErrorMsg("Could not capture photo. Try again.");
      return;
    }
    setErrorMsg(null);
    const file = dataURLtoFile(screenshot, `selfie-${Date.now()}.jpg`);
    setMode("file");
    handleUpload(file);
  }, [handleUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxSize: MAX_SIZE,
    multiple: false,
    disabled: progress === "uploading",
  });

  const rootClass = isStart
    ? "photo-upload photo-upload--start flex flex-col gap-3"
    : "flex flex-col gap-3";

  const toggleClass = isStart
    ? "photo-upload-mode-toggle"
    : "flex rounded-lg border border-[var(--border)] overflow-hidden text-xs";

  const modeBtn = (active: boolean) =>
    isStart
      ? `photo-upload-mode-btn ${active ? "photo-upload-mode-btn--active" : ""}`
      : `flex-1 py-1.5 transition-colors ${
          active
            ? "bg-[var(--accent)] text-white"
            : "text-[var(--text-secondary)] hover:bg-gray-50"
        }`;

  const dropzoneClass = [
    isStart
      ? "photo-upload-dropzone text-center text-sm cursor-pointer transition-colors select-none"
      : "border-2 border-dashed rounded-lg text-center text-sm cursor-pointer transition-colors select-none",
    compact ? "p-4" : isStart ? "p-4" : "p-6",
    isDragActive
      ? isStart
        ? "photo-upload-dropzone--drag border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent)]"
        : "border-[var(--accent)] bg-[var(--accent)]/5 text-[var(--accent)]"
      : progress === "error"
        ? "border-red-400 text-red-500"
        : isStart
          ? "text-[var(--text-secondary)] hover:border-[var(--accent)]"
          : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]",
    progress === "uploading" ? "opacity-60 cursor-wait" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClass}>
      <div className={toggleClass}>
        <button
          type="button"
          onClick={() => {
            setMode("file");
            setCameraError(null);
          }}
          className={modeBtn(mode === "file")}
        >
          Upload
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("camera");
            setErrorMsg(null);
          }}
          className={modeBtn(mode === "camera")}
        >
          Selfie
        </button>
      </div>

      {mode === "file" ? (
        <div {...getRootProps()} className={dropzoneClass}>
          <input {...getInputProps()} />
          {isDragActive ? (
            <p>Drop it!</p>
          ) : progress === "uploading" ? (
            <p className="animate-pulse">
              {isStart ? "Mira is analyzing your photo…" : "Uploading…"}
            </p>
          ) : progress === "done" ? (
            <p>
              Photo uploaded.{" "}
              <span className="underline text-[var(--accent)]">Replace?</span>
            </p>
          ) : (
            <p>
              {isStart ? (
                <>
                  Drop your selfie here or{" "}
                  <span className="underline text-[var(--accent)]">browse</span>
                </>
              ) : (
                <>
                  Drop selfie here or{" "}
                  <span className="underline text-[var(--accent)]">click to choose</span>
                </>
              )}
              <br />
              <span className="text-xs opacity-70">JPG / PNG · max 10 MB</span>
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 items-center">
          {cameraError ? (
            <div
              className={
                isStart
                  ? "rounded-2xl p-6 text-center text-sm text-red-500 border border-red-200/60 bg-red-50/50"
                  : "border-2 border-dashed border-red-300 rounded-lg p-6 text-center text-sm text-red-500"
              }
            >
              Camera unavailable. Use file upload instead.
            </div>
          ) : (
            <>
              <div
                className={
                  isStart
                    ? "photo-upload-webcam-wrap w-full"
                    : "rounded-lg overflow-hidden border border-[var(--border)] w-full"
                }
              >
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  videoConstraints={{ facingMode: "user", width: 480, height: 480 }}
                  onUserMedia={() => setCameraReady(true)}
                  onUserMediaError={() => setCameraError("Permission denied")}
                  className="w-full max-h-[240px] object-cover"
                  mirrored
                />
              </div>
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!cameraReady || progress === "uploading"}
                className="w-full py-2 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                {progress === "uploading" ? "Uploading…" : "Capture selfie"}
              </button>
            </>
          )}
        </div>
      )}

      {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}

      {preview && progress !== "error" && !hideInlinePreview && (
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
