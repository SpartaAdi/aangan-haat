import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { supabaseConfig } from "@/lib/supabase/config";
import { loadMyPhotos } from "./load";
import { photoUrl, type PhotoReason } from "./rules";

export type PhotoView = { id: string; status: "pending" | "live" | "rejected"; src: string | null; reason: PhotoReason | null; note: string | null };

/**
 * The host's own photos with an address the browser can show: live ones from the public bucket, photos that are being
 * checked through 2-minute signed links from the private one. Only the owner reads them (RLS).
 */
export async function loadPhotoViews(supabase: SupabaseClient, businessId: string): Promise<PhotoView[]> {
  const photos = await loadMyPhotos(supabase, businessId);
  const base = supabaseConfig()?.url ?? "";
  const storage = new SupabaseStorageAdapter(supabase);
  return Promise.all(
    photos.map(async (p) => {
      let src: string | null = null;
      if (p.status === "live" && p.moved_at) src = photoUrl(base, p.business_id, p.id, "small");
      else if (p.status === "pending" || p.status === "live") {
        const link = await storage.signedReadUrl("photo-review", `${p.business_id}/${p.id}_s.jpg`, 120);
        src = link.ok ? link.url : null;
      }
      return { id: p.id, status: p.status === "live" ? "live" : p.status === "pending" ? "pending" : "rejected", src, reason: p.reason, note: p.reason_note } as const;
    }),
  );
}
