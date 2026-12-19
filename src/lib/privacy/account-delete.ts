import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteAuthUser } from "@/lib/adapters/auth/admin";
import type { StorageAdapter } from "@/lib/adapters/storage/types";

export type AccountDeleteReport = { due: number; deleted: number; failed: number };

/**
 * S12a Part 4, nightly: accounts whose 7-day wait has run out. The database first unlinks their children from
 * host rosters and closes their pages (system_account_delete_due), then hands back any flat-proof files. We
 * delete those files, then the sign-in user (the cascade removes the rest), then write the audit row.
 * A person whose files can't be removed is left for the next night, so nothing is orphaned in storage.
 */
export async function runAccountDeletion(db: SupabaseClient, storage: StorageAdapter): Promise<AccountDeleteReport> {
  const due = await db.rpc("system_account_delete_due");
  if (due.error) throw new Error("account_delete_due");
  const rows = (due.data ?? []) as { profile_id: string; files: string[] | null }[];
  let deleted = 0;
  let failed = 0;
  for (const row of rows) {
    let filesOk = true;
    for (const path of row.files ?? []) {
      const r = await storage.remove("verification", path);
      if (!r.ok) filesOk = false;
    }
    if (!filesOk) {
      failed++;
      continue;
    }
    const gone = await deleteAuthUser(db, row.profile_id);
    if (!gone.ok) {
      failed++;
      continue;
    }
    await db.rpc("system_account_deleted", { p_profile: row.profile_id });
    deleted++;
  }
  return { due: rows.length, deleted, failed };
}
