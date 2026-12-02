"use client";

import { ImageOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

type Photo = { small: string; large: string; w: number | null; h: number | null };

/**
 * Hero gallery (aangan-ui §3): photos of the space at ~45% of the screen, native swipe with snap
 * points (no gesture JS), counter pill "1 / 6" in a contrast pill. First photo loads first.
 */
export function Gallery({ photos, title }: { photos: Photo[]; title: string }) {
  const t = useTranslations("pub");
  const tl = useTranslations("listing");
  const row = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (photos.length === 0) {
    return (
      <div className="grid h-[30dvh] place-items-center bg-chip-neutral text-ink-3">
        <span className="inline-flex items-center gap-2 text-small">
          <ImageOff className="size-5" aria-hidden />
          {tl("noPhoto")}
        </span>
      </div>
    );
  }

  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (i !== index) setIndex(Math.min(photos.length - 1, Math.max(0, i)));
  };

  return (
    <div className="relative">
      <div
        ref={row}
        onScroll={onScroll}
        className="snap-row flex h-[45dvh] max-h-[520px] min-h-[240px] overflow-x-auto bg-chip-neutral"
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
        tabIndex={0}
      >
        {photos.map((p, i) => (
          <div key={p.large} className="h-full w-full shrink-0 snap-center" role="group" aria-label={t("photoCount", { n: i + 1, total: photos.length })}>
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
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <span
          aria-live="polite"
          className="absolute right-3 bottom-3 rounded-pill border border-white/30 bg-ink/70 px-2.5 py-1 text-small font-semibold text-white tabular-nums"
        >
          {t("photoCount", { n: index + 1, total: photos.length })}
        </span>
      )}
    </div>
  );
}
