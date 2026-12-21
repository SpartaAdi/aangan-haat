/**
 * S10c Part I · the one canonical address (Production). S-DOMAIN (21 Dec 2026): https://aanganhaat.com.
 * NEXT_PUBLIC_SITE_ORIGIN wins when it is set and a clean https origin; otherwise the canonical domain, so a forgotten
 * env var can never put the old Vercel address into a new poster or share link. Previews and local runs never use
 * this (src/lib/site.ts appOrigin, src/lib/push/config.ts pushOrigin take their own host).
 */
export const CANONICAL_DOMAIN_ORIGIN = "https://aanganhaat.com";

export function canonicalOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const v = env.NEXT_PUBLIC_SITE_ORIGIN?.trim().replace(/\/+$/, "");
  return v && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(v) ? v : CANONICAL_DOMAIN_ORIGIN;
}

export const CANONICAL_ORIGIN_VALUE = canonicalOrigin();
