import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { hookSecretBytes } from "./webhook";

/**
 * Supabase's own code is kept for at most 10 minutes so the server can complete the Supabase sign-in
 * after the Firebase token is checked (bridgePhone). It is never stored in plain text: AES-256-GCM with a key
 * derived (HKDF) from the hook secret, which only the server and Supabase know.
 */
function key(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", hookSecretBytes(secret), Buffer.alloc(0), "aangan-sms-bridge-v1", 32));
}

export function sealOtp(secret: string, otp: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const ct = Buffer.concat([cipher.update(otp, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ct].map((b) => b.toString("base64url")).join(".");
}

export function openOtp(secret: string, sealed: string): string | null {
  try {
    const [iv, tag, ct] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    if (!iv || !tag || !ct) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
