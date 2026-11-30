/**
 * Admin gate (S3a), pure so it's unit-tested. The database checks the same three things in
 * public.is_admin(): admin role, aal2, and a TOTP step younger than 12 hours.
 */
export const ADMIN_TOTP_MAX_AGE_S = 12 * 60 * 60;

/** Newest TOTP step in the token's `amr`, in seconds, or null. */
export function lastTotpSeconds(amr: unknown): number | null {
  if (!Array.isArray(amr)) return null;
  const times = amr
    .filter((a): a is { method: unknown; timestamp: unknown } => !!a && typeof a === "object" && (a as { method?: unknown }).method === "totp")
    .map((a) => Number(a.timestamp))
    .filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

export function totpFresh(amr: unknown, nowSeconds: number = Math.floor(Date.now() / 1000)): boolean {
  const last = lastTotpSeconds(amr);
  return last !== null && nowSeconds - last < ADMIN_TOTP_MAX_AGE_S;
}

/** hidden → 404 (not signed in / not admin) · enrol → QR set-up · code → enter the 6 digits · ok → console. */
export type AdminGate = "hidden" | "enrol" | "code" | "ok";

export function adminGate(input: {
  signedIn: boolean;
  hasRole: boolean;
  aal: "aal1" | "aal2" | null;
  amr: unknown;
  totpFactorId: string | null;
  nowSeconds?: number;
}): AdminGate {
  if (!input.signedIn || !input.hasRole) return "hidden";
  if (!input.totpFactorId) return "enrol";
  if (input.aal !== "aal2" || !totpFresh(input.amr, input.nowSeconds)) return "code";
  return "ok";
}

export const isSixDigits = (code: unknown): code is string => typeof code === "string" && /^\d{6}$/.test(code);
