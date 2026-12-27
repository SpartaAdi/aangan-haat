"use client";

import { ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { PHOTO_MAX, PHOTO_MIN } from "@/lib/host/rules";
import { pickPhoto } from "@/lib/host/pick-photo";
import { dropPhoto, keepPhoto, keptPhotos, thumb } from "@/lib/onboarding/photos";
import { cn } from "@/lib/utils";
import { PhotoRules } from "./PhotoRules";

type View = { id: string; src: string };
type Problem = "type" | "tooBig" | "image" | "six" | "same";

/** R4a · screen 4 before the page is saved: several photos in one go, made small here, kept on this phone. */
export function PhonePhotos({ draft, guest, onCount, need }: { draft: string; guest: boolean; onCount: (n: number) => void; need: string | null }) {
  const t = useTranslations("photos");
  const ts = useTranslations("setup");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [views, setViews] = useState<View[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const show = useCallback(async () => {
    const now = (await keptPhotos(draft)).map((p) => ({ id: p.id, src: thumb(p) }));
    setViews((was) => {
      was?.forEach((v) => URL.revokeObjectURL(v.src));
      return now;
    });
    onCount(now.length);
  }, [draft, onCount]);
  useEffect(() => {
    queueMicrotask(() => void show());
  }, [show]);

  const add = async (files: File[]) => {
    if (input.current) input.current.value = "";
    if (!files.length || busy) return;
    setProblem(null);
    setBusy(true);
    // One after the other: six big photos at once is more than a small phone can hold.
    for (const f of files) {
      const p = await pickPhoto(f);
      const r = typeof p === "string" ? p : await keepPhoto({ draft, hash: p.hash, large: await p.large.arrayBuffer(), small: await p.small.arrayBuffer(), width: p.width, height: p.height });
      if (r !== "kept") setProblem(r);
      if (r === "six") break;
      await show();
    }
    setBusy(false);
  };

  const n = views?.length ?? 0;
  return (
    <div className="space-y-4" data-need="photos">
      <PhotoRules />
      {n > 0 && (
        <ul className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3" data-testid="kept-photos">
          {views!.map((v, i) => (
            <li key={v.id} className="relative aspect-[4/3] overflow-hidden rounded-card bg-sand">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture that is only on this phone */}
              <img src={v.src} alt="" className="size-full object-cover" />
              {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-pill bg-ink/75 px-2 py-0.5 text-micro text-white">{t("cover")}</span>}
              <button
                type="button"
                aria-label={t("remove")}
                onClick={() => void dropPhoto(v.id).then(show)}
                className="pressable absolute top-0 right-0 grid size-11 place-items-center"
              >
                <span className="grid size-8 place-items-center rounded-pill border border-white/40 bg-ink/75 text-white">
                  <X className="size-4" aria-hidden />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {n < PHOTO_MAX && (
        <label
          htmlFor={id}
          aria-disabled={busy}
          className={cn("pressable flex min-h-[72px] cursor-pointer items-center justify-center gap-3 rounded-card border-[1.5px] border-dashed bg-brand-tint p-4 text-body font-semibold text-brand", need ? "border-danger" : "border-brand/50", busy && "pointer-events-none")}
        >
          <ImagePlus className="size-6 shrink-0" aria-hidden />
          <span aria-live="polite">{busy ? t("preparing") : n ? ts("photosMore") : ts("photosPick")}</span>
        </label>
      )}
      <input ref={input} id={id} type="file" accept="image/*" multiple className="sr-only" data-testid="photo-input" disabled={busy || views === null} onChange={(e) => void add([...(e.target.files ?? [])])} />
      {(problem || need) && (
        <p role="alert" className="text-small font-semibold text-danger" data-testid="need-photos">
          {problem ? t(`error.${problem}`) : need}
        </p>
      )}
      {n > 0 && (
        <p className="text-small text-ink-3">
          {t("count", { count: n })}
          {guest && ` · ${ts("photosKept")}`}
        </p>
      )}
      {n < PHOTO_MIN && <PhotoRules.Ideas />}
    </div>
  );
}
