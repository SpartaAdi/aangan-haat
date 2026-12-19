import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * S12a: server-only Auth admin calls (secret-key client). Kept apart from the browser-facing AuthAdapter so no
 * page can ever import it. Deleting the sign-in user removes its passkeys and sessions with it, and the
 * database cascade (profile → everything that hangs off it) does the rest. Firebase holds no copy: the phone
 * bridge deletes its Firebase user right after sign-in (src/lib/phone/firebase-client.ts).
 */
export async function deleteAuthUser(db: SupabaseClient, userId: string): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await db.auth.admin.deleteUser(userId);
  if (!error) return { ok: true };
  // Already gone counts as done (a retried night).
  if (error.status === 404) return { ok: true };
  return { ok: false, detail: error.message };
}
