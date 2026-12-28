"use client";

import { useTranslations } from "next-intl";
import { useEffect, type CSSProperties } from "react";
import { track } from "@/lib/adapters/analytics/track";
import type { Screen } from "@/lib/onboarding/setup";

/**
 * R4a · "Step 3 of 8" in words, with the bars under it. The numbers are counted for this person (setup.ts), never fixed.
 */
export function SetupSteps({ screen, step, total }: { screen: Screen; step: number; total: number }) {
  const t = useTranslations("host");
  return (
    <div className="pt-1">
      <SetupCount screen={screen} />
      <p className="text-small font-semibold text-ink-2" data-testid="setup-step" data-screen={screen}>
        {t("stepOf", { step, total })}
      </p>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line">
            <span className="progress-fill block h-full origin-left rounded-pill bg-brand" style={{ "--fill": i < step ? 1 : 0 } as CSSProperties} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** One plain count says how far somebody got (Privacy names it): the screen's name and nothing else. "sent" is the end. */
export function SetupCount({ screen }: { screen: Screen | "sent" }) {
  useEffect(() => track("setup_step", { step: screen }), [screen]);
  return null;
}
