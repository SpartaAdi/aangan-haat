"use client";

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { PhotoSending } from "@/components/aangan/onboarding/PhotoSending";
import type { PhotoView } from "@/lib/host/photo-views";
import { pickPhoto } from "@/lib/host/pick-photo";
import { PHOTO_MAX } from "@/lib/host/rules";
import { onSending, sendPhotos, sendingIdle, sendingNow, type PhotoProblem } from "@/lib/host/send-photos";
import { keepPhoto } from "@/lib/onboarding/photos";
import { cn } from "@/lib/utils";
import { photoRemove, photoReorder } from "../actions";

type Problem = "type" | "tooBig" | "image" | "keepTwo" | PhotoProblem;

const chip = {
  pending: "bg-wait text-warn-ink",
  live: "bg-cat-services-tint text-cat-services-ink",
  rejected: "bg-danger-tint text-danger",
} as const;

/**
 * Her photos, top = cover. Add → shrink in the browser (two sizes, EXIF gone) → kept on the phone until they have
 * arrived → straight to the private review bucket via one-time links → "Being checked" (or live in post mode).
 * Order: up/down buttons (no drag: works with one thumb and a screen reader).
 */
export function PhotoManager({ pageId, photos, paused }: { pageId: string; photos: PhotoView[]; paused: boolean }) {
  const t = useTranslations("photos");
  const router = useRouter();
  const ids = useId();
  const input = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const sending = useSyncExternalStore(onSending, sendingNow, sendingIdle).now > 0;
  const [problem, setProblem] = useState<Problem | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [pending, start] = useTransition();
  const active = photos.filter((p) => p.status !== "rejected");
  const list = order ? (order.map((id) => photos.find((p) => p.id === id)).filter(Boolean) as PhotoView[]) : photos;
  const full = active.length >= PHOTO_MAX;
  const busy = preparing || sending || pending;

  // R4a: a picked photo first stands safely on the phone, then goes. If the connection drops it is still there.
  const add = async (files: File[]) => {
    setProblem(null);
    if (input.current) input.current.value = "";
    if (!files.length) return;
    setPreparing(true);
    for (const f of files) {
      const p = await pickPhoto(f);
      const r = typeof p === "string" ? p : await keepPhoto({ draft: pageId, hash: p.hash, large: await p.large.arrayBuffer(), small: await p.small.arrayBuffer(), width: p.width, height: p.height });
      if (r !== "kept") setProblem(r);
    }
    setPreparing(false);
    const n = await sendPhotos([pageId]);
    const { problem: why, waiting } = sendingNow();
    if (why && !waiting) setProblem(why);
    setOrder(null);
    if (n) router.refresh();
  };

  const move = (id: string, dir: -1 | 1) => {
    const ids = list.filter((p) => p.status !== "rejected").map((p) => p.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    const a = ids[i] as string;
    ids[i] = ids[j] as string;
    ids[j] = a;
    setOrder([...ids, ...photos.filter((p) => p.status === "rejected").map((p) => p.id)]); // optimistic
    start(async () => {
      const r = await photoReorder(ids);
      if (!r.ok) {
        setOrder(null);
        setProblem("failed");
      } else router.refresh();
    });
  };

  const remove = (id: string) =>
    start(async () => {
      setProblem(null);
      const r = await photoRemove(id);
      setConfirming(null);
      if (!r.ok) return setProblem(r.problem === "keep_two" ? "keepTwo" : "failed");
      setOrder(null);
      router.refresh();
    });

  const reorderable = list.filter((p) => p.status !== "rejected");

  return (
    <div className="space-y-4">
      <p className="text-small font-semibold text-ink-3" aria-live="polite">
        {t("count", { count: active.length })}
      </p>
      {list.length > 0 && (
        <ul className="space-y-3" data-testid="photo-list">
          {list.map((p) => {
            const pos = reorderable.findIndex((x) => x.id === p.id);
            return (
              <li key={p.id} className="rounded-card bg-surface p-3 shadow-card" data-testid="photo-item" data-status={p.status}>
                <div className="flex gap-3">
                  <div className="relative size-24 shrink-0 overflow-hidden rounded-chip bg-sand">
                    {p.src ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed / public storage links; no Vercel image service (ARCHITECTURE §1)
                      <img src={p.src} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
                    ) : (
                      <span aria-hidden className="grid size-full place-items-center text-ink-3">
                        <Trash2 className="size-6" />
                      </span>
                    )}
                    {pos === 0 && <span className="absolute bottom-1 left-1 rounded-pill bg-ink/75 px-2 py-0.5 text-micro text-white">{t("cover")}</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={cn("inline-block rounded-pill px-2.5 py-0.5 text-small font-semibold", chip[p.status])}>{t(`status.${p.status}`)}</span>
                    {p.status === "rejected" && p.reason && (
                      <p className="mt-1 break-words text-small text-ink-2">
                        {t("rejectedWhy", { reason: p.reason === "other" && p.note ? p.note : t(`reason.${p.reason}`) })}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.status !== "rejected" && (
                        <>
                          <IconButton label={t("moveUp")} disabled={busy || pos <= 0} onClick={() => move(p.id, -1)}>
                            <ArrowUp className="size-5" aria-hidden />
                          </IconButton>
                          <IconButton label={t("moveDown")} disabled={busy || pos < 0 || pos >= reorderable.length - 1} onClick={() => move(p.id, 1)}>
                            <ArrowDown className="size-5" aria-hidden />
                          </IconButton>
                        </>
                      )}
                      <IconButton label={p.status === "rejected" ? t("dismiss") : t("remove")} disabled={busy} onClick={() => (p.status === "rejected" ? remove(p.id) : setConfirming(p.id))}>
                        <Trash2 className="size-5" aria-hidden />
                      </IconButton>
                    </div>
                  </div>
                </div>
                {confirming === p.id && (
                  <div className="mt-3 rounded-chip bg-bg p-3" role="group" aria-label={t("removeSure")}>
                    <p className="text-body text-ink">{t("removeSure")}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button type="button" disabled={busy} onClick={() => remove(p.id)} className="pressable min-h-11 rounded-card border-[1.5px] border-danger bg-surface text-body font-semibold text-danger disabled:opacity-45">
                        {t("removeYes")}
                      </button>
                      <button type="button" onClick={() => setConfirming(null)} className="pressable min-h-11 rounded-card bg-brand text-body font-semibold text-white">
                        {t("removeNo")}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <PhotoSending pages={[pageId]} own />
      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {t(`error.${problem}`)}
        </p>
      )}

      {!full && !paused && (
        <>
          <label
            htmlFor={`${ids}-file`}
            aria-disabled={busy}
            className={cn(
              "pressable flex min-h-[72px] cursor-pointer items-center justify-center gap-3 rounded-card border-[1.5px] border-dashed border-brand/50 bg-brand-tint/50 p-4 text-body font-semibold text-brand",
              busy && "pointer-events-none opacity-60",
            )}
          >
            <ImagePlus className="size-6 shrink-0" aria-hidden />
            <span>{preparing ? t("preparing") : sending ? t("sending") : active.length ? t("addAnother") : t("add")}</span>
          </label>
          <input
            ref={input}
            id={`${ids}-file`}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            data-testid="photo-input"
            disabled={busy}
            onChange={(e) => void add([...(e.target.files ?? [])])}
          />
        </>
      )}
    </div>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="pressable grid size-11 place-items-center rounded-chip border border-line bg-surface text-ink-2 disabled:opacity-35"
    >
      {children}
    </button>
  );
}
