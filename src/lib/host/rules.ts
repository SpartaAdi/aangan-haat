/**
 * Host page rules (S4). Pure, unit-tested. The database decides publishing (business_checklist);
 * these mirror its limits so screens can explain them before the server refuses.
 */
import type { BusinessType } from "@/lib/onboarding/catalog";
import { HOST_STATE_KEYS, hostStateKeysFor, type HostAnswers, type HostStateKey } from "./state-keys";

export { HOST_STATE_KEYS, hostStateKeysFor, type HostAnswers, type HostStateKey };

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

/** https://aanganhaat.com/p/k7m2qx/priyas-dance-class */
export function pagePath(code: string, name: string): string {
  const slug = slugify(name);
  return slug ? `/p/${code}/${slug}` : `/p/${code}`;
}

export function pageUrl(origin: string, code: string, name: string): string {
  return `${origin.replace(/\/+$/, "")}${pagePath(code, name)}`;
}

/** Where an open came from (S4b): a poster QR scan or a shared link. Only a daily number per page is kept. */
export const OPEN_SOURCES = ["qr", "wa"] as const;
export type OpenSource = (typeof OPEN_SOURCES)[number];
export function isOpenSource(v: unknown): v is OpenSource {
  return typeof v === "string" && (OPEN_SOURCES as readonly string[]).includes(v);
}

/** Adds ?s=qr / ?s=wa to a page link (replacing any earlier s). The page counts it, then removes it. */
export function withSource(url: string, source: OpenSource): string {
  const [path, hash] = url.split("#", 2) as [string, string | undefined];
  const [base, query = ""] = path.split("?", 2) as [string, string | undefined];
  const params = new URLSearchParams(query);
  params.set("s", source);
  return `${base}?${params.toString()}${hash !== undefined ? `#${hash}` : ""}`;
}

/**
 * What a poster QR holds: the permanent /p/<code> only, never the name part, so renaming the page
 * never breaks a printed poster (Aditya, 3 Dec). https://aanganhaat.com/p/k7m2qx?s=qr
 */
export function qrTarget(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/p/${code}?s=qr`;
}

/** The same address without ?s=, printed under the QR for anyone who types it. */
export function shortPageUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/p/${code}`;
}

/**
 * Poster name size, as a share of the poster width (cqw), stepped down by length so a 60-character
 * name (the database maximum) still wraps onto at most 4 lines on A5 and is never cut.
 */
export function posterNameSize(name: string): number {
  const n = [...name.trim()].length;
  if (n <= 14) return 11;
  if (n <= 20) return 9;
  if (n <= 34) return 7;
  if (n <= 46) return 6.2;
  return 5.4;
}

/** The QR code's box on the poster, in the same measure: a little smaller the more lines the name takes. 5.6 cm on A5 at the least. */
export const posterQrSize = (name: string) => {
  const size = posterNameSize(name);
  return size > 9 ? 46 : size > 8 ? 42 : 38;
};

/** F2: the drawing on the poster's sign, in the same measure: smaller when the name needs the room. */
export const posterEmblemSize = (name: string) => {
  const size = posterNameSize(name);
  return size > 9 ? 13 : size > 8 ? 11.5 : size > 6.5 ? 10 : 8.5;
};

/**
 * F2: the poster's line under the code says what a scan shows, and it must be true for that page: a class with a
 * batch shows times and fees, a kitchen with a dish its menu, a service or maker with a priced item its prices.
 * Anything else: the page.
 */
export function posterScanKey(type: string, has: { batches: number; dishes: number; priced: number }): "scan" | "scanClass" | "scanFood" | "scanItems" {
  if (type === "class" && has.batches > 0) return "scanClass";
  if (type === "food" && has.dishes > 0) return "scanFood";
  if ((type === "service" || type === "made") && has.priced > 0) return "scanItems";
  return "scan";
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
  /** S11a: food pages only. The number is checked by Aangan on FoSCoS; the declaration is the version in force. */
  fssai?: boolean;
  fssai_status?: "none" | "pending" | "checked" | "rejected";
  declaration?: boolean;
  menu_on?: number;
  /** S11a Part F: at least one menu item switched on (business_publish re-checks it). */
  menu?: boolean;
  /** S11b: service / made-at-home pages only. At least one item switched on (business_publish re-checks it). */
  catalog_on?: number;
  items?: boolean;
  status: "draft" | "live" | "paused";
  can_publish: boolean;
};

export type OpenItem = "photos" | "bio" | "when" | "host_states" | "flat" | "mobile" | "menu" | "fssai" | "declaration" | "items";

/** Items still open, in checklist order (for "Still to do" on the publish screen). Food pages add menu, FSSAI + declaration. */
export function openItems(c: Checklist): OpenItem[] {
  const base = (["photos", "bio", "when", "host_states", "flat", "mobile"] as const).filter((k) => !c[k]);
  // S11b: the key is there only on service / made-at-home pages.
  if (c.items === false) return [...base, "items"];
  if (!c.food) return base;
  return [...base, ...(["menu", "fssai", "declaration"] as const).filter((k) => !c[k])];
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
