import "server-only";
import { cookies, headers } from "next/headers";
import { PASSKEY_HINT_COOKIE } from "./passkey";

/** Supabase challenge ids are UUIDs; allow a little slack, never anything that isn't an id. */
export function isChallengeId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9-]{8,64}$/.test(v);
}

/** A serialized PublicKeyCredential: Supabase verifies every byte, we only refuse junk and huge bodies. */
export function isCredentialJSON(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const c = v as Record<string, unknown>;
  if (c.type !== "public-key" || typeof c.id !== "string" || typeof c.rawId !== "string") return false;
  if (!c.response || typeof c.response !== "object") return false;
  try {
    return JSON.stringify(v).length < 20_000;
  } catch {
    return false;
  }
}

const HINT_MAX_AGE = 60 * 60 * 24 * 400;

async function secure(): Promise<boolean> {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
}

/** Device hint (no personal data): "this browser has signed in with a passkey before". */
export async function setPasskeyHint(): Promise<void> {
  (await cookies()).set(PASSKEY_HINT_COOKIE, "1", { path: "/", sameSite: "lax", secure: await secure(), httpOnly: false, maxAge: HINT_MAX_AGE });
}

export async function clearPasskeyHint(): Promise<void> {
  (await cookies()).delete(PASSKEY_HINT_COOKIE);
}

export async function hasPasskeyHint(): Promise<boolean> {
  return (await cookies()).get(PASSKEY_HINT_COOKIE)?.value === "1";
}
