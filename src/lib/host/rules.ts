/**
 * Host page rules (S4). Pure, unit-tested. The database decides publishing (business_checklist);
 * these mirror its limits so screens can explain them before the server refuses.
 */
import type { BusinessType } from "@/lib/onboarding/catalog";

export const PHOTO_MIN = 2;
export const PHOTO_MAX = 6;
/** Large photo (page hero) and small photo (thumbnails, WhatsApp card), long edge in px. */
export const PHOTO_LARGE_EDGE = 1600;
export const PHOTO_SMALL_EDGE = 480;
/** Picked file limit before shrinking (phone cameras: 3–12 MB). */
export const PHOTO_PICK_MAX_BYTES = 25 * 1024 * 1024;

export const BIO_MIN = 20;
export const BIO_MAX = 500;
export const WHEN_MAX = 200;

export const HOST_STATE_KEYS = ["smoke_free", "pets", "air_purifier", "camera", "first_aid", "separate_area", "parents_watch"] as const;
export type HostStateKey = (typeof HOST_STATE_KEYS)[number];
/** Yes / No per item (Aditya, 2 Dec): neighbours see both answers. */
export type HostAnswers = Partial<Record<HostStateKey, boolean>>;

/** Which "Host states" items a page type is asked (same rule as private.host_state_keys in SQL). */
export function hostStateKeysFor(type: BusinessType): HostStateKey[] {
  return type === "class" || type === "event" ? [...HOST_STATE_KEYS] : ["smoke_free", "pets", "air_purifier", "camera"];
}

/** Every item for the type answered Yes or No. */
export function answersComplete(type: BusinessType, a: HostAnswers | null | undefined): boolean {
  return !!a && hostStateKeysFor(type).every((k) => typeof a[k] === "boolean");
}

export const PAGE_REASONS = ["photos", "wrong_details", "food_rules", "child_safety", "complaint", "host_asked", "other"] as const;
export type PageReason = (typeof PAGE_REASONS)[number];
export const PHOTO_REASONS = ["children", "not_the_space", "unclear", "personal_info", "other"] as const;
export type PhotoReason = (typeof PHOTO_REASONS)[number];

export const PAGE_CODE = /^[23456789abcdefghjkmnpqrstuvwxyz]{6}$/;
export function isPageCode(v: unknown): v is string {
  return typeof v === "string" && PAGE_CODE.test(v);
}

/**
 * Readable part of a share link: lower-case ASCII words joined by "-", at most 40 characters.
 * Hindi or emoji names give "" (the link is then just /p/<code>). Never needed to find the page.
 */
export function slugify(name: string): string {
  const s = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length <= 40) return s;
  const cut = s.slice(0, 40);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > 10 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, "");
}

/** https://aangan-haat.vercel.app/p/k7m2qx/priyas-dance-class */
export function pagePath(code: string, name: string): string {
  const slug = slugify(name);
  return slug ? `/p/${code}/${slug}` : `/p/${code}`;
}

export function pageUrl(origin: string, code: string, name: string): string {
  return `${origin.replace(/\/+$/, "")}${pagePath(code, name)}`;
}

/** Public file addresses in the space-photos bucket (no Vercel image service involved). */
export function photoUrl(supabaseUrl: string, businessId: string, photoId: string, size: "large" | "small"): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/space-photos/${businessId}/${photoId}${size === "small" ? "_s" : ""}.jpg`;
}

export type Checklist = {
  photos_live: number;
  photos_pending: number;
  photos_rejected: number;
  photos: boolean;
  bio: boolean;
  when: boolean;
  host_states: boolean;
  flat: boolean;
  mobile: boolean;
  food: boolean;
  status: "draft" | "live" | "paused";
  can_publish: boolean;
};

/** Items still open, in checklist order (for "Still to do" on the publish screen). */
export function openItems(c: Checklist): Array<"photos" | "bio" | "when" | "host_states" | "flat" | "mobile"> {
  return (["photos", "bio", "when", "host_states", "flat", "mobile"] as const).filter((k) => !c[k]);
}

/**
 * Public text (About you, When) must not carry a flat number or a phone number: public pages show the
 * tower only (CLAUDE.md rule 10) and the number is shared only through "WhatsApp <name>".
 * Flat: "B2-102", "b2 - 102", "B-2/102" (a dash or slash between tower and flat; "B2 since 2019" passes). Phone: 10 digits (spaces / dashes allowed), optional +91.
 */
export function revealsPrivate(text: string): "flat" | "phone" | null {
  if (/\b[AB]\s*-?\s*\d{1,2}\s*[-/]\s*\d{2,4}\b/i.test(text)) return "flat";
  const digits = text.replace(/[\s\-().]/g, "");
  if (/(?:\+?91)?[6-9]\d{9}/.test(digits)) return "phone";
  return null;
}

/** Last 4 digits of a mobile for "Signed-in neighbours can WhatsApp you on ••••1234". */
export function last4(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length >= 4 ? d.slice(-4) : null;
}
