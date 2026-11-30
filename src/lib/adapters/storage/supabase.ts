import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { Bucket, StorageAdapter } from "./types";

/**
 * Supabase Storage with the signed-in person's own session (storage RLS applies), or with a given
 * client (the retention job passes the secret-key client). No Supabase code reaches the browser:
 * the browser only receives a one-time URL.
 */
export class SupabaseStorageAdapter implements StorageAdapter {
  constructor(private readonly given?: SupabaseClient) {}
  private async client() {
    return this.given ?? (await createSupabaseServer());
  }

  async signedUploadUrl(bucket: Bucket, path: string) {
    const { data, error } = await (await this.client()).storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
    if (error || !data) return { ok: false as const, detail: error?.message ?? "no_url" };
    return { ok: true as const, url: data.signedUrl };
  }

  async signedReadUrl(bucket: "verification", path: string, seconds: number) {
    const { data, error } = await (await this.client()).storage.from(bucket).createSignedUrl(path, Math.min(seconds, 300));
    if (error || !data) return { ok: false as const, detail: error?.message ?? "no_url" };
    return { ok: true as const, url: data.signedUrl };
  }

  async remove(bucket: Bucket, path: string) {
    const client = await this.client();
    const { error } = await client.storage.from(bucket).remove([path]);
    if (error) return { ok: false as const, detail: error.message };
    // remove() also "succeeds" when RLS hid the file. Only trust it if the file is really gone
    // (the database refuses the decision otherwise, but say so clearly here).
    const folder = path.split("/").slice(0, -1).join("/");
    const name = path.split("/").pop() ?? "";
    const { data: still } = await client.storage.from(bucket).list(folder, { search: name, limit: 1 });
    if (still?.some((f) => f.name === name)) return { ok: false as const, detail: "still_there" };
    return { ok: true as const };
  }
}
