import type { Bucket, StorageAdapter } from "./types";

export class FakeStorageAdapter implements StorageAdapter {
  readonly files = new Map<string, Blob>();
  async upload(bucket: Bucket, path: string, file: Blob) {
    this.files.set(`${bucket}/${path}`, file);
    return { path };
  }
  async remove(bucket: Bucket, path: string) {
    this.files.delete(`${bucket}/${path}`);
  }
  publicUrl(bucket: "space-photos", path: string) {
    return `/fake-storage/${bucket}/${encodeURI(path)}`;
  }
}
