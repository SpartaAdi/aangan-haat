"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { notify } from "@/lib/toast";
import { hidePage } from "./actions";

/** "Hide my page" — small, at the bottom, with a "Sure?" step (never confirm-shaming). */
export function HidePage() {
  const t = useTranslations("page");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="pressable inline-flex min-h-11 w-full items-center justify-center text-body font-semibold text-ink-2 underline underline-offset-4">
        {t("hide")}
      </button>
    );
  }
  return (
    <div className="rounded-card bg-surface p-4 shadow-card" role="group" aria-label={t("hide")}>
      <p className="text-body text-ink">{t("hideSure")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await hidePage();
              if (r.ok) {
                void notify(t("hidden"));
                router.refresh();
              } else void notify(t("failed"));
              setAsking(false);
            })
          }
          className="pressable min-h-11 rounded-card border-[1.5px] border-danger bg-surface px-3 text-body font-semibold text-danger disabled:opacity-45"
        >
          {t("hideYes")}
        </button>
        <button type="button" onClick={() => setAsking(false)} className="pressable min-h-11 rounded-card bg-brand px-3 text-body font-semibold text-white">
          {t("hideNo")}
        </button>
      </div>
    </div>
  );
}
