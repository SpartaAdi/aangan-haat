/**
 * Where a person goes after a successful code / Google sign-in (DESIGN.md §5.5):
 * name and consent (18+ and choices, R3a: one screen) → mobile (hosts must, residents may skip) → finish (sync local
 * answers). "consent" alone is the screen of someone who already has a name.
 * Pure: unit-tested without a database.
 */
import { hasRequiredConsent, needsReaccept, type ConsentRow } from "@/lib/consent";

export type SignInIntent = { as: "host" | "resident"; next: string };
export type FlowStep = "name" | "consent" | "reaccept" | "mobile" | "finish";

export const INTENT_COOKIE = "aangan_signin";
export const MOBILE_SKIP_COOKIE = "aangan_mobile_skip";
export const TEXT_SIZE_COOKIE = "aangan_text";
/** R3a: this phone last signed in with Google (src/lib/auth/google-hint.ts). */
export const GOOGLE_HINT_COOKIE = "ah_go";

const BASE = "https://aangan.invalid";

/**
 * S12b (security review F1): a path that stays on this site. Browsers drop tabs and new lines inside a URL, so
 * "/<tab>/evil.com" would become "//evil.com"; and they read "\\" as "/". So: no control characters, spaces or
 * backslashes anywhere, and the path, resolved as a browser would, must keep our origin.
 */
export function isSameSitePath(path: unknown): path is string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return false;
  if (/[\u0000-\u0020\u007f\\]/.test(path)) return false;
  try {
    const u = new URL(path, BASE);
    return u.origin === BASE && u.pathname.startsWith("/") && !u.pathname.startsWith("//");
  } catch {
    return false;
  }
}

/** Only same-site paths, never back into the sign-in screens. */
export function safeNext(path: unknown, fallback = "/"): string {
  if (!isSameSitePath(path)) return fallback;
  if (path.startsWith("/signin") || path.startsWith("/auth") || path.startsWith("/api")) return fallback;
  return path.slice(0, 300);
}

const OLD_FIRST_OPEN: readonly string[] = ["/language", "/welcome", "/onboarding", "/onboarding/resident"];

/**
 * R3a · addresses whose screen is gone, for old links and home-screen tabs (null = not one of them). The first-open
 * screens open Home; the mobile screen opens sign-in, where the box now stands, with what it carried (`as`, `next`).
 * "/onboarding/host" stays.
 */
export function movedAddress(pathname: string, search = ""): { pathname: string; search: string } | null {
  if (OLD_FIRST_OPEN.includes(pathname)) return { pathname: "/", search: "" };
  if (pathname === "/signin/phone") return { pathname: "/signin", search };
  return null;
}

export function parseIntent(raw: string | undefined): SignInIntent {
  try {
    const v = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    return { as: v.as === "host" ? "host" : "resident", next: safeNext(v.next) };
  } catch {
    return { as: "resident", next: "/" };
  }
}

export type AccountState = {
  fullName: string | null;
  phone: string | null;
  consents: ConsentRow[];
};

export function nextStep(account: AccountState, intent: SignInIntent, mobileSkipped: boolean): FlowStep {
  if (!account.fullName?.trim()) return "name";
  // S12b: agreed to an older wording (draft-1 / pilot-1) → one "We've updated our terms" screen, then on as before.
  if (needsReaccept(account.consents)) return "reaccept";
  if (!hasRequiredConsent(account.consents)) return "consent";
  // Hosts need a verified mobile: parents reach them on WhatsApp.
  if (!account.phone && (intent.as === "host" || !mobileSkipped)) return "mobile";
  return "finish";
}

export const STEP_PATH: Record<FlowStep, string> = {
  name: "/signin/name",
  consent: "/signin/consent",
  reaccept: "/signin/updated",
  mobile: "/signin/mobile",
  finish: "/signin/finish",
};

/**
 * 12-month rule (ARCHITECTURE.md §1): sessions refresh silently, but a fresh sign-in is required
 * once the last real sign-in is older than this. `amr` timestamps come from the access token.
 */
export const MAX_SIGN_IN_AGE_SECONDS = 365 * 24 * 60 * 60;

export function lastSignInSeconds(amr: unknown): number | null {
  if (!Array.isArray(amr)) return null;
  // The admin's TOTP code is a second step, not a sign-in: it must not reset the 12-month clock.
  const times = amr.filter((a) => !(a && typeof a === "object" && (a as { method?: unknown }).method === "totp")).map((a) => (a && typeof a === "object" ? Number((a as { timestamp?: unknown }).timestamp) : NaN)).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

export function signInTooOld(amr: unknown, nowSeconds: number = Math.floor(Date.now() / 1000)): boolean {
  const last = lastSignInSeconds(amr);
  return last !== null && nowSeconds - last > MAX_SIGN_IN_AGE_SECONDS;
}
