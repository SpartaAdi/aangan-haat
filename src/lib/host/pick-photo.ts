/**
 * R4a · One picked file → checked, fingerprinted and made small on the phone. Shared by set-up (kept on the phone) and
 * My page › Photos (sent at once). The drawing code loads on the tap.
 */
import { PHOTO_PICK_MAX_BYTES } from "./rules";

export type Prepared = { hash: string; large: Blob; small: Blob; width: number; height: number };

export async function pickPhoto(file: File): Promise<Prepared | "type" | "tooBig" | "image"> {
  if (!(file.type.startsWith("image/") || /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name))) return "type";
  if (file.size > PHOTO_PICK_MAX_BYTES) return "tooBig";
  try {
    // Fingerprint of the picked file (Aditya, 4 Dec): the same photo can't be added twice.
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    return { hash, ...(await (await import(/* webpackChunkName: "photo" */ "./prepare-photo")).preparePhoto(file)) };
  } catch {
    return "image";
  }
}
