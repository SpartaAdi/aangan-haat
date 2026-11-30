import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StorageAdapter } from "@/lib/adapters/storage";

export type ExpiryReport = { expired: number; abandoned: number; orphans: number; failed: number };

/**
 * Daily retention job (S3a; Legal Pack retention table): a flat-check file still waiting after 30
 * days is deleted and the request marked "expired"; unfinished uploads (> 1 day) and stray files
 * are deleted too. File first, then the row: the database refuses to close a request whose file exists.
 */
export async function runVerificationExpiry(db: SupabaseClient, storage: StorageAdapter): Promise<ExpiryReport> {
  const report: ExpiryReport = { expired: 0, abandoned: 0, orphans: 0, failed: 0 };
  const { data, error } = await db.rpc("system_verification_due");
  if (error) throw new Error(`due: ${error.code ?? error.message}`);
  for (const row of (data ?? []) as { request_id: string | null; file_path: string | null; status: string }[]) {
    if (row.file_path) {
      const removed = await storage.remove("verification", row.file_path);
      if (!removed.ok) {
        report.failed++;
        continue;
      }
    }
    if (!row.request_id) {
      report.orphans++;
      continue;
    }
    const { error: closeError } = await db.rpc("system_close_verification", { p_request: row.request_id });
    if (closeError) report.failed++;
    else if (row.status === "pending") report.expired++;
    else report.abandoned++;
  }
  return report;
}
