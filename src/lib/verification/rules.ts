/** Flat verification (S3a): the shared rules for the resident screen, the admin console and tests. */
import { TOWERS } from "@/lib/society";

export const METHODS = ["mygate", "rent_agreement", "maintenance_bill"] as const;
export type Method = (typeof METHODS)[number];
export const REASONS = ["unclear", "mismatch", "wrong_document", "other"] as const;
export type Reason = (typeof REASONS)[number];
export type FlatStatus = "unverified" | "pending" | "verified";
export type RequestStatus = "uploading" | "pending" | "approved" | "rejected" | "expired" | "abandoned";

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_EDGE = 1600;
/** Phones hand us big photos; we only refuse what we can't sensibly shrink. */
export const MAX_SOURCE_IMAGE_BYTES = 40 * 1024 * 1024;
export const SIGNED_READ_SECONDS = 120;
export const NOTE_MAX = 300;

export const isMethod = (v: unknown): v is Method => typeof v === "string" && (METHODS as readonly string[]).includes(v);
export const isReason = (v: unknown): v is Reason => typeof v === "string" && (REASONS as readonly string[]).includes(v);

/** "B2" + " 102 " → "B2-102"; null if the tower is unknown or the number isn't 2–4 digits. */
export function flatNo(tower: string, number: string): string | null {
  const t = tower.trim().toUpperCase();
  const n = number.replace(/\s/g, "");
  if (!TOWERS.includes(t) || !/^\d{2,4}$/.test(n)) return null;
  return `${t}-${n}`;
}

/** Width/height that fit inside `max` on the long edge, never upscaled. */
export function fitWithin(width: number, height: number, max = MAX_IMAGE_EDGE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max) return { width, height };
  const k = max / long;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

export type FileCheck = { ok: true; kind: "image" | "pdf" } | { ok: false; problem: "type" | "too_big" };

/** What may be picked. PDFs must already be ≤ 5 MB (we can't shrink them); photos get shrunk. */
export function checkPicked(file: { type: string; size: number; name: string }): FileCheck {
  const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (pdf) return file.size <= MAX_PDF_BYTES ? { ok: true, kind: "pdf" } : { ok: false, problem: "too_big" };
  if (file.type.startsWith("image/") || /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) {
    return file.size <= MAX_SOURCE_IMAGE_BYTES ? { ok: true, kind: "image" } : { ok: false, problem: "too_big" };
  }
  return { ok: false, problem: "type" };
}

/** What the resident sees. "expired" + "rejected" both lead to "Try again". */
export type ResidentView =
  | { state: "none" }
  | { state: "review"; flatNo: string; submittedAt: string }
  | { state: "confirmed"; flatNo: string }
  | { state: "rejected"; reason: Reason; note: string | null; tower: string | null }
  | { state: "expired"; tower: string | null };

export function residentView(
  profile: { flat_status: FlatStatus; flat_no: string | null },
  latest: { status: RequestStatus; flat_no: string | null; reason: string | null; reason_note: string | null; submitted_at: string | null } | null,
): ResidentView {
  if (profile.flat_status === "verified" && profile.flat_no) return { state: "confirmed", flatNo: profile.flat_no };
  if (latest?.status === "pending" && latest.flat_no && latest.submitted_at) return { state: "review", flatNo: latest.flat_no, submittedAt: latest.submitted_at };
  // R5a: "Try again" starts with the tower of the last try. The number is typed again: it may be what was wrong.
  const tower = latest?.flat_no?.split("-")[0] || null;
  if (latest?.status === "rejected" && isReason(latest.reason)) return { state: "rejected", reason: latest.reason, note: latest.reason_note, tower };
  if (latest?.status === "expired") return { state: "expired", tower };
  return { state: "none" };
}
