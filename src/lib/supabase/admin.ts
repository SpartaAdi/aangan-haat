import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

/**
 * Server-only client with the secret key (bypasses RLS). Used ONLY for: the sms_challenge bridge, the
 * nightly job, and moving / deleting photo files AFTER the database authorised it (S4, src/lib/host/photo-files.ts).
 * Never import from a client component; `server-only` makes that a build error.
 */
export function createSupabaseAdmin(env: NodeJS.ProcessEnv = process.env): SupabaseClient {
  const config = supabaseConfig(env);
  const secret = env.SUPABASE_SECRET_KEY;
  if (!config || !secret) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(config.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
