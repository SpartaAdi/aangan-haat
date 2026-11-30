/**
 * Where a person goes after a successful code / Google sign-in (DESIGN.md §5.5):
 * name → consent (18+ and choices) → mobile (hosts must, residents may skip) → finish (sync local answers).
 * Pure: unit-tested without a database.
 */
import { hasRequiredConsent, type ConsentRow } from "@/lib/consent";

export type SignInIntent = { as: "host" | "resident"; next: string };
export type FlowStep = "name" | "consent" | "mobile" | "finish";

export const INTENT_COOKIE = "aangan_signin";
export const MOBILE_SKIP_COOKIE = "aangan_mobile_skip";
export const ONBOARDED_COOKIE = "aangan_onboarded";
export const TEXT_SIZE_COOKIE = "aangan_text";

/** Only same-site paths, never back into the sign-in screens. */
export function safeNext(path: unknown, fallback = "/"): string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (path.startsWith("/signin") || path.startsWith("/auth") || path.startsWith("/api")) return fallback;
  return path.slice(0, 300);
}

/**
 * Where to continue after the first-open language choice: any same-site page, including sign-in
 * (a shared sign-in link must land on sign-in). Never the API or auth callbacks.
 */
export function safeReturn(path: unknown, fallback = "/welcome"): string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (path.startsWith("/api") || path.startsWith("/auth") || path.startsWith("/language")) return fallback;
  return path.slice(0, 300);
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
  if (!hasRequiredConsent(account.consents)) return "consent";
  // Hosts need a verified mobile: parents reach them on WhatsApp.
  if (!account.phone && (intent.as === "host" || !mobileSkipped)) return "mobile";
  return "finish";
}

export const STEP_PATH: Record<FlowStep, string> = {
  name: "/signin/name",
  consent: "/signin/consent",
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
