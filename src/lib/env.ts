/** Environment helpers. Server-side reads; `NEXT_PUBLIC_*` values are inlined at build time. */

/** The /dev/ui gallery (with clearly marked SAMPLE data) never appears on production. */
export function isDevGalleryEnabled(vercelEnv: string | undefined = process.env.VERCEL_ENV): boolean {
  return vercelEnv !== "production";
}
