/**
 * Browser only. Re-draws a photo at ≤ 1600 px on its long edge and re-encodes it as JPEG.
 * Re-encoding through a canvas keeps only pixels: EXIF (GPS location, camera, time) is gone.
 * Orientation from EXIF is applied first, so the picture stays the right way up.
 */
import { fitWithin, MAX_IMAGE_EDGE } from "./rules";

export async function decode(file: Blob): Promise<{ draw: CanvasImageSource; width: number; height: number; close: () => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { draw: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  } catch {
    // Older Safari: an <img> applies EXIF orientation by default.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return { draw: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
  }
}

export async function shrinkPhoto(file: Blob, max = MAX_IMAGE_EDGE): Promise<Blob> {
  const src = await decode(file);
  try {
    const { width, height } = fitWithin(src.width, src.height, max);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff"; // PNG transparency → white, not black, in a JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(src.draw, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode failed");
    return blob;
  } finally {
    src.close();
  }
}

/** A real PDF starts with "%PDF-". */
export async function looksLikePdf(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}
