import type { Bucket, StorageAdapter } from "./types";

export class FakeStorageAdapter implements StorageAdapter {
  readonly files = new Map<string, Blob>();
  /** Makes the next remove() fail, to test "delete failed → decision not saved". */
  failNextRemove = false;
  async signedUploadUrl(bucket: Bucket, path: string) {
    return { ok: true as const, url: `/fake-storage/upload/${bucket}/${encodeURI(path)}` };
  }
  async signedReadUrl(bucket: "verification" | "photo-review", path: string) {
    return this.files.has(`${bucket}/${path}`) ? { ok: true as const, url: `/fake-storage/${bucket}/${encodeURI(path)}` } : { ok: false as const, detail: "not_found" };
  }
  async copyAcross(from: Bucket, to: Bucket, path: string) {
    const f = this.files.get(`${from}/${path}`);
    if (!f) return { ok: false as const, detail: "not_found" };
    this.files.set(`${to}/${path}`, f);
    return { ok: true as const };
  }
  async remove(bucket: Bucket, path: string) {
    if (this.failNextRemove) {
      this.failNextRemove = false;
      return { ok: false as const, detail: "fake_failure" };
    }
    this.files.delete(`${bucket}/${path}`);
    return { ok: true as const };
  }
}
