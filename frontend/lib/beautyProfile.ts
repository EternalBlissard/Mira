import type { BeautyProfile } from "@/lib/types";

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function dig(obj: unknown, ...keys: string[]): unknown {
  let cur: unknown = obj;
  for (const key of keys) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

export function formatUndertone(profile: BeautyProfile | null | undefined): string | null {
  if (!profile?.skin_tone) return null;
  const raw =
    profile.skin_tone.undertone ??
    (dig(profile.skin_tone, "results", "undertone") as string | undefined);
  if (!raw || typeof raw !== "string") return null;
  const label = capitalize(raw.trim());
  return label.toLowerCase().includes("undertone")
    ? label
    : `${label} undertones`;
}

export function formatFaceShape(profile: BeautyProfile | null | undefined): string | null {
  if (!profile?.face_analysis) return null;
  const fa = profile.face_analysis;
  const raw =
    (dig(fa, "face_shape") as string | undefined) ??
    (dig(fa, "face_shape_type") as string | undefined) ??
    (dig(fa, "results", "face_shape") as string | undefined) ??
    (dig(fa, "results", "face_shape_type") as string | undefined) ??
    (dig(fa, "whole", "face_shape") as string | undefined);

  if (!raw || typeof raw !== "string") return null;
  const label = capitalize(raw.trim().replace(/_/g, " "));
  return label.toLowerCase().includes("face")
    ? label
    : `${label} face shape`;
}

export function hasBeautyTraits(profile: BeautyProfile | null | undefined): boolean {
  return Boolean(formatUndertone(profile) || formatFaceShape(profile));
}
