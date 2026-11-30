/** A claim link's key: 24 random bytes as 32 url-safe characters (made in SQL, only its hash stored). */
export function isClaimToken(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{32}$/.test(v);
}
