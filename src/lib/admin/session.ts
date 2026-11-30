import "server-only";
import { auth } from "@/lib/auth/account";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { adminGate, type AdminGate } from "./rules";

export type AdminSession = { gate: AdminGate; totpFactorId: string | null; userId: string | null; hasEmail: boolean };

/** Where this request stands for /admin. The database re-checks role + aal2 + 12 h on every call. */
export async function loadAdminGate(): Promise<AdminSession> {
  if (!supabaseConfig()) return { gate: "hidden", totpFactorId: null, userId: null, hasEmail: false };
  try {
    const supabase = await createSupabaseServer();
    const [status, role, claims] = await Promise.all([auth().mfaStatus(), supabase.rpc("has_admin_role"), supabase.auth.getClaims()]);
    const gate = adminGate({ signedIn: status.aal !== null, hasRole: role.data === true, aal: status.aal, amr: status.amr, totpFactorId: status.totpFactorId });
    const sub = (claims.data?.claims as { sub?: string } | undefined)?.sub ?? null;
    return { gate, totpFactorId: status.totpFactorId, userId: sub, hasEmail: status.hasEmail };
  } catch {
    return { gate: "hidden", totpFactorId: null, userId: null, hasEmail: false };
  }
}
