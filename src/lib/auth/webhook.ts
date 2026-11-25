import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Standard Webhooks signature check (what Supabase Auth hooks use).
 * secret: "v1,whsec_<base64>" as shown in the Supabase dashboard.
 * Signed content: `${webhook-id}.${webhook-timestamp}.${body}`, HMAC-SHA256, base64.
 */
export function hookSecretBytes(secret: string): Buffer {
  const raw = secret.replace(/^v1,/, "").replace(/^whsec_/, "");
  return Buffer.from(raw, "base64");
}

export function signWebhook(secret: string, id: string, timestamp: number, body: string): string {
  const sig = createHmac("sha256", hookSecretBytes(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${sig}`;
}

export function verifyWebhook(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds = 5 * 60,
): boolean {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isInteger(ts) || Math.abs(nowSeconds - ts) > toleranceSeconds) return false;
  const expected = Buffer.from(signWebhook(secret, id, ts, body).slice(3), "base64");
  return signature.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const given = Buffer.from(value, "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
