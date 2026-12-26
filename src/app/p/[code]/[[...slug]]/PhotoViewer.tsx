"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";
import type { Photo } from "./Gallery";

/** R3a · all photos, whole and full size, one beside the other. The browser's own <dialog>: Back and Esc close it. */
export function PhotoViewer({ photos, start, title, onClose }: { photos: Photo[]; start: number; title: string; onClose: () => void }) {
  const t = useTranslations("pub");
  const tc = useTranslations("common");
  const box = useRef<HTMLDialogElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);

  useLayoutEffect(() => {
    if (box.current && !box.current.open) box.current.showModal();
    if (row.current) row.current.scrollLeft = start * row.current.clientWidth;
  }, [start]);

  return (
    <dialog ref={box} onClose={onClose} aria-label={title} className="swap-in m-0 h-dvh max-h-none w-screen max-w-none touch-pan-x touch-pinch-zoom overscroll-contain bg-ink p-0 text-white" data-testid="photo-viewer">
      <div
        ref={row}
        className="snap-row flex h-full overflow-x-auto"
        onScroll={(e) => setIndex(Math.min(photos.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))))}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
      >
        {photos.map((p, i) => (
          <div key={p.large} className="h-full w-full shrink-0 snap-center" role="group" aria-label={t("photoCount", { n: i + 1, total: photos.length })}>
            {/* eslint-disable-next-line @next/next/no-img-element -- public storage files, two sizes; no Vercel image service (ARCHITECTURE §1) */}
            <img src={p.large} width={p.w ?? undefined} height={p.h ?? undefined} alt="" loading={i === start ? "eager" : "lazy"} decoding="async" className="size-full object-contain" />
          </div>
        ))}
      </div>
      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3">
        <span className="rounded-pill bg-black/60 px-3 py-1 text-small font-semibold tabular-nums" aria-live="polite">
          {t("photoCount", { n: index + 1, total: photos.length })}
        </span>
        <button type="button" onClick={() => box.current?.close()} aria-label={tc("close")} className="pressable pointer-events-auto grid size-12 place-items-center rounded-pill bg-black/60 text-white" data-testid="photo-close">
          <X className="size-6" aria-hidden />
        </button>
      </div>
    </dialog>
  );
}
