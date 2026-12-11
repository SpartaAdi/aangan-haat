import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StorageAdapter } from "@/lib/adapters/storage/types";

type Work = { photo_id: string | null; action: "move" | "delete" | "purge" | "orphan"; large_path: string; small_path: string | null };
export type PhotoWorkReport = { moved: number; deleted: number; orphans: number; failed: number };

/**
 * Does the file work the database asked for (public.system_photo_work), with the secret-key client:
 *  - move: approved (or post-mode) photo → copy both files review → public, mark moved, delete review copies;
 *  - delete: rejected / removed / stale upload → delete both files from both buckets, then record it;
 *  - purge: files of a photo whose page was deleted (S7c; the row is gone) → same, then record it;
 *  - orphan: a review file with no photo row → delete.
 * The database refuses "moved" / "files gone" unless storage really shows it, so a half-done step is
 * simply picked up again by the nightly job.
 */
export async function runPhotoWork(db: SupabaseClient, storage: StorageAdapter, photoId?: string): Promise<PhotoWorkReport> {
  const report: PhotoWorkReport = { moved: 0, deleted: 0, orphans: 0, failed: 0 };
  const { data, error } = await db.rpc("system_photo_work", photoId ? { p_photo: photoId } : {});
  if (error) return { ...report, failed: 1 };
  for (const w of (data ?? []) as Work[]) {
    try {
      const paths = [w.large_path, w.small_path].filter((p): p is string => !!p);
      if (w.action === "move" && w.photo_id) {
        for (const p of paths) {
          const c = await storage.copyAcross("photo-review", "space-photos", p);
          if (!c.ok) throw new Error(c.detail);
        }
        const moved = await db.rpc("system_photo_moved", { p_photo: w.photo_id });
        if (moved.error) throw new Error(moved.error.message);
        for (const p of paths) await storage.remove("photo-review", p);
        report.moved++;
      } else if ((w.action === "delete" || w.action === "purge") && w.photo_id) {
        for (const p of paths) {
          for (const bucket of ["photo-review", "space-photos"] as const) {
            const r = await storage.remove(bucket, p);
            if (!r.ok) throw new Error(r.detail);
          }
        }
        const gone = await db.rpc(w.action === "purge" ? "system_photo_purged" : "system_photo_files_gone", { p_photo: w.photo_id });
        if (gone.error) throw new Error(gone.error.message);
        report.deleted++;
      } else if (w.action === "orphan") {
        const r = await storage.remove("photo-review", w.large_path);
        if (!r.ok) throw new Error(r.detail);
        report.orphans++;
      }
    } catch {
      report.failed++;
    }
  }
  return report;
}
