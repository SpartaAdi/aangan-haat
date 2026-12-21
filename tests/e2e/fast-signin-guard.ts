/** S-TEST · fastSignIn only ever talks to a Supabase on this machine (never Preview or Production). */
export function assertLocalSupabase(url: string | undefined): string {
  if (!url) throw new Error("fastSignIn: SUPABASE_URL is not set (.env.local); it runs only against the local Supabase");
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error(`fastSignIn: SUPABASE_URL is not a URL`);
  }
  if (host !== "127.0.0.1" && host !== "localhost") throw new Error(`fastSignIn refuses a non-local SUPABASE_URL (${host})`);
  return url;
}
