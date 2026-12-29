"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { onSending, sendPhotos, sendingIdle, sendingNow } from "@/lib/host/send-photos";

/**
 * R4a · One line that says where the picked photos are: on their way, or still safe on this phone with "Try again".
 * It says nothing when nothing waits. The screen is read again once photos have arrived.
 * R4b · Once they are there, the line stays and says so, in the same step and one line high. It used to go away, and what
 * stood below it jumped up by up to 57 px: a finger that was down at that moment could lift beside its button, and the
 * tap was lost (scripts/probes/lost-tap.mjs --screens note).
 */
export function PhotoSending({ pages, own = false }: { pages: string[]; /** A photo screen says problems about one photo itself. */ own?: boolean }) {
  const t = useTranslations("setup.photo");
  const tp = useTranslations("photos");
  const router = useRouter();
  const s = useSyncExternalStore(onSending, sendingNow, sendingIdle);
  // Only what arrives while this screen is open: the next screen doesn't say it again.
  const [before] = useState(() => sendingNow().round);
  const key = pages.join();
  useEffect(() => {
    let here = true;
    const go = () => void sendPhotos(key.split(",")).then((n) => n > 0 && here && router.refresh());
    go();
    // The connection is back: go on without being asked.
    window.addEventListener("online", go);
    return () => {
      here = false;
      window.removeEventListener("online", go);
    };
  }, [key, router]);

  if (s.now)
    return (
      <p role="status" className="rounded-card bg-brand-tint px-3 py-2.5 text-small font-semibold text-brand" data-testid="photos-sending">
        {t("sending", { n: s.now, total: s.total })}
      </p>
    );
  if (!s.problem && s.sent > 0 && s.round > before && !own)
    return (
      <p role="status" className="rounded-card bg-success-tint px-3 py-2.5 text-small font-semibold text-success-ink" data-testid="photos-sent">
        {t("sent", { n: s.sent })}
      </p>
    );
  if (!s.problem || (own && !s.waiting)) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 rounded-card bg-surface p-3 shadow-card" data-testid="photos-waiting">
      <p className="min-w-0 flex-1 basis-48 text-small text-danger">{s.waiting ? `${s.problem === "failed" ? "" : `${tp(`error.${s.problem}`)} `}${t("failed", { n: s.waiting })}` : tp(`error.${s.problem}`)}</p>
      {s.waiting > 0 && (
        <button type="button" onClick={() => void sendPhotos(pages).then((n) => n > 0 && router.refresh())} className="pressable min-h-11 px-2 text-body font-semibold text-brand" data-testid="photos-again">
          {t("again")}
        </button>
      )}
    </div>
  );
}
