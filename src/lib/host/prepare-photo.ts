/**
 * Browser only (loaded on tap). One decode, two JPEGs: large (≤ 1600 px, page) and small (≤ 480 px,
 * thumbnails + WhatsApp card). Re-drawing through a canvas keeps only pixels, so EXIF (GPS location,
 * camera, time) is gone; EXIF orientation is applied first so the picture stays the right way up.
 */
import { decode } from "@/lib/verification/shrink-photo";
import { fitWithin } from "@/lib/verification/rules";
import { PHOTO_LARGE_EDGE, PHOTO_SMALL_EDGE } from "./rules";

async function encode(src: CanvasImageSource, w: number, h: number, max: number, quality: number) {
  const size = fitWithin(w, h, max);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.drawImage(src, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("encode failed");
  return { blob, ...size };
}

export async function preparePhoto(file: Blob): Promise<{ large: Blob; small: Blob; width: number; height: number }> {
  const src = await decode(file);
  try {
    const large = await encode(src.draw, src.width, src.height, PHOTO_LARGE_EDGE, 0.82);
    const small = await encode(src.draw, src.width, src.height, PHOTO_SMALL_EDGE, 0.78);
    return { large: large.blob, small: small.blob, width: large.width, height: large.height };
  } finally {
    src.close();
  }
}
