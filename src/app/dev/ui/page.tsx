import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDevGalleryEnabled } from "@/lib/env";
import { MotionProvider } from "@/lib/motion/MotionProvider";
import { Gallery } from "./Gallery";

export const metadata: Metadata = { title: "Design gallery", robots: { index: false, follow: false } };

/** Hidden gallery of every token and component. Never served on production (VERCEL_ENV=production). */
export default function DevUiPage() {
  if (!isDevGalleryEnabled()) notFound();
  return (
    <MotionProvider>
      <Gallery />
    </MotionProvider>
  );
}
