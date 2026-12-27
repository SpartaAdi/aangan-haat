"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showNeed } from "@/components/aangan/onboarding/SetupParts";
import type { ContentProblem } from "@/lib/host/content";

type Answer = { ok: true } | { ok: false; problem: string; content?: ContentProblem };

/** Save, then the next screen. What was typed stays in the boxes when it didn't work. */
export function useNext(to: string) {
  const router = useRouter();
  const t = useTranslations("setup");
  const tx = useTranslations("content");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  return {
    tried,
    busy,
    problem,
    refused,
    label: busy ? t("saving") : t("next"),
    clear: () => {
      setProblem(null);
      setRefused(null);
    },
    next: async (need: string | null, save: () => Promise<Answer>, wordAt?: string) => {
      if (busy) return;
      setTried(true);
      setProblem(null);
      if (need) return showNeed(need);
      setBusy(true);
      const r = await save().catch((): Answer => ({ ok: false, problem: "failed" }));
      if (r.ok) return router.push(to);
      setBusy(false);
      if (r.content && wordAt) {
        setRefused(tx(r.content.kind, { word: r.content.word }));
        return showNeed(wordAt);
      }
      setProblem(r.content ? tx(r.content.kind, { word: r.content.word }) : t("saveFailed"));
    },
    later: { label: t("later"), onClick: () => router.push(to) },
  };
}
