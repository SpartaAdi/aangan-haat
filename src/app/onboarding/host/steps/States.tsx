"use client";

import { useTranslations } from "next-intl";
import { hostStateKeysFor, type HostAnswers, type HostStateKey } from "@/lib/host/rules";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";

/**
 * R4a · screen 5: every "Host states" line on one screen, word for word, each answered by hand. Nothing is answered
 * beforehand. `missing`: Next was tapped and this line has no answer yet.
 */
export function States({ type, value, onChange, missing }: { type: BusinessType; value: HostAnswers; onChange: (a: HostAnswers) => void; missing: HostStateKey | null }) {
  const t = useTranslations("states");
  const ts = useTranslations("setup");
  return (
    <div>
      <p className="text-body text-ink-2">{t("intro")}</p>
      <ul className="lines mt-3">
        {hostStateKeysFor(type).map((k) => {
          const label = t(`items.${k === "camera" && type !== "class" && type !== "event" ? "cameraWork" : k}`);
          return (
            <li key={k} data-need={`state-${k}`} className="scroll-mt-20 py-2.5">
              <div className="flex items-center gap-3">
                <p id={`line-${k}`} className="min-w-0 flex-1 break-words text-body font-semibold leading-snug text-ink">
                  {label}
                </p>
                <div className="flex shrink-0 gap-1.5" role="radiogroup" aria-labelledby={`line-${k}`}>
                  {([true, false] as const).map((v) => {
                    const on = value[k] === v;
                    return (
                      <button
                        key={String(v)}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onChange({ ...value, [k]: v })}
                        className={cn("pressable min-h-11.5 min-w-13 rounded-pill border-[1.5px] px-3 text-body font-semibold", on ? "border-brand bg-brand text-white" : missing === k ? "border-danger bg-surface text-ink" : "border-line bg-surface text-ink")}
                      >
                        {v ? t("yes") : t("no")}
                      </button>
                    );
                  })}
                </div>
              </div>
              {missing === k && (
                <p role="alert" className="mt-1 break-words text-small font-semibold text-danger" data-testid="need-state">
                  {ts("need.state", { line: label })}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
