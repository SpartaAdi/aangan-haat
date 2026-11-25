/** StorageAdapter — Supabase Storage from S3/S4. Buckets per ARCHITECTURE.md §4.8. */
export type Bucket = "verification" | "space-photos";

export interface StorageAdapter {
  upload(bucket: Bucket, path: string, file: Blob): Promise<{ path: string }>;
  remove(bucket: Bucket, path: string): Promise<void>;
  /** Only for public buckets (space-photos). Verification files are never public. */
  publicUrl(bucket: "space-photos", path: string): string;
}
