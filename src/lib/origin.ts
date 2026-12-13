/**
 * S10c Part I · the one canonical address (Production). Set NEXT_PUBLIC_SITE_ORIGIN when the custom domain is switched
 * on (docs/plans/custom-domain.md); until then it is the Vercel address, exactly as before.
 */
const FALLBACK = "https://aangan-haat.vercel.app";

export function canonicalOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const v = env.NEXT_PUBLIC_SITE_ORIGIN?.trim().replace(/\/+$/, "");
  return v && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(v) ? v : FALLBACK;
}

export const CANONICAL_ORIGIN_VALUE = canonicalOrigin();
