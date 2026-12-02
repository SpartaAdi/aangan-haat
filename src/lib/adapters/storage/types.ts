/** StorageAdapter — Supabase Storage from S3a. Buckets per ARCHITECTURE.md §4.8. */
export type Bucket = "verification" | "photo-review" | "space-photos";

export type StorageResult<T> = ({ ok: true } & T) | { ok: false; detail: string };

export interface StorageAdapter {
  /**
   * One-time upload link for `path` (the browser PUTs the file straight to storage, so files never pass
   * through our server's 4.5 MB request limit). Created with the caller's session: storage RLS decides.
   */
  signedUploadUrl(bucket: Bucket, path: string): Promise<StorageResult<{ url: string }>>;
  /** Short-lived read link (seconds). Private buckets only; RLS decides who may create it. */
  signedReadUrl(bucket: "verification" | "photo-review", path: string, seconds: number): Promise<StorageResult<{ url: string }>>;
  /** Server only (secret-key client): copy a file's bytes between buckets (review → public). */
  copyAcross(from: Bucket, to: Bucket, path: string): Promise<StorageResult<object>>;
  /** Deletes the file. ok only when storage confirms the file is gone (also when it was already gone). */
  remove(bucket: Bucket, path: string): Promise<StorageResult<object>>;
}
