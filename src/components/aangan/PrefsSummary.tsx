"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect } from "react";
import { PREFS_TOAST_KEY, RESIDENT_KEY, hasFlag, parseResident, setFlag, type ResidentAnswers } from "@/lib/onboarding/local";
import { useStored } from "@/lib/onboarding/useStored";
import { notify } from "@/lib/toast";

/**
 * "Showing Food, Learn & Play for 5–7 near B2 · Change" (DESIGN.md §5.3). Signed-in: from the account;
 * guests: from the answers kept on the phone. After the resident journey, a one-time toast says it too.
 */
export function PrefsSummary({ server, justOnboarded }: { server: ResidentAnswers | null; justOnboarded: boolean }) {
  const t = useTranslations("homePrefs");
  const tc = useTranslations("categories");
  const local = useStored(RESIDENT_KEY, parseResident);
  const a = server ?? local ?? null;

  // One-time toast (an external side effect, so it belongs in an effect).
  useEffect(() => {
    if (!a || !justOnboarded) return;
    const has = !!a.tower || a.interests.length > 0 || a.ages.length > 0;
    if (has && !hasFlag(PREFS_TOAST_KEY)) {
      setFlag(PREFS_TOAST_KEY);
      void notify(t("toast", sentenceArgs(a, (k) => tc(k), t("everything"))));
    }
  }, [a, justOnboarded, t, tc]);

  if (!a || (!a.tower && !a.interests.length && !a.ages.length)) return null;
  return (
    <div className="mt-4 flex items-center gap-3 rounded-card bg-brand-tint p-3.5">
      <SlidersHorizontal className="size-5 shrink-0 text-brand" aria-hidden />
      <p className="min-w-0 flex-1 text-body text-ink" data-testid="prefs-summary">
        {t("showing", sentenceArgs(a, (k) => tc(k), t("everything")))}
      </p>
      <Link href="/onboarding/resident" className="pressable inline-flex min-h-11 shrink-0 items-center px-2 text-body font-semibold text-brand">
        {t("change")}
      </Link>
    </div>
  );
}

function sentenceArgs(a: ResidentAnswers, label: (k: ResidentAnswers["interests"][number]) => string, everything: string) {
  return {
    what: a.interests.length ? a.interests.map(label).join(", ") : everything,
    ages: a.ages.length ? a.ages.map((b) => b.replace("-", "–")).join(", ") : "none",
    tower: a.tower ?? "none",
  };
}
