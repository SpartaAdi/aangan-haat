"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { onTap } from "@/lib/on-tap";
import type { PhotoViewer as Viewer } from "./PhotoViewer";

const PhotoViewer = onTap<ComponentProps<typeof Viewer>>(() => import("./PhotoViewer").then((m) => m.PhotoViewer));

export type Photo = { small: string; large: string; w: number | null; h: number | null };

/**
 * Photos of the space (aangan-ui §3; R3a): a band of about a fifth of the screen, so that price, days and seats stand
 * under it on the first screen. A tap opens all of them, whole and full size. Native swipe with snap points (no gesture
 * JS), counter pill "1 / 6". First photo loads first.
 */
export function Gallery({ photos, title, empty, className }: { photos: Photo[]; title: string; /** What stands there without a photo (F2: nothing). */ empty: ReactNode; className?: string }) {
  const t = useTranslations("pub");
  const row = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState<number | null>(null);

  if (photos.length === 0) return empty;

  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (i !== index) setIndex(Math.min(photos.length - 1, Math.max(0, i)));
  };

  return (
    <div className={className ? `relative ${className}` : "relative"}>
      <div
        ref={row}
        onScroll={onScroll}
        className="snap-row flex h-[21svh] max-h-[220px] min-h-[104px] overflow-x-auto bg-sand"
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
        tabIndex={0}
      >
        {photos.map((p, i) => (
          <button key={p.large} type="button" onPointerDown={PhotoViewer.warm} onClick={() => setFull(i)} className="h-full w-full shrink-0 snap-center" aria-label={t("photoOpen", { n: i + 1 })} data-testid="photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- public storage files, two sizes; no Vercel image service (ARCHITECTURE §1) */}
            <img
              src={p.small}
              srcSet={`${p.small} 480w, ${p.large} 1600w`}
              sizes="(min-width: 512px) 512px, 100vw"
              width={p.w ?? undefined}
              height={p.h ?? undefined}
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              className="size-full object-cover"
            />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <span
          aria-live="polite"
          className="pointer-events-none absolute right-3 bottom-3 rounded-pill border border-white/30 bg-ink/70 px-2.5 py-1 text-small font-semibold text-white tabular-nums"
        >
          {t("photoCount", { n: index + 1, total: photos.length })}
        </span>
      )}
      {full !== null && <PhotoViewer photos={photos} start={full} title={title} onClose={() => setFull(null)} />}
    </div>
  );
}
