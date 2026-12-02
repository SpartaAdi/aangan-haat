"use client";

import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type Step = {
  label: string;
  done: boolean;
  /** Not available yet: shown greyed out, not tappable, with this note (e.g. "Coming in the next update"). */
  comingSoon?: string;
  /** Live step: the whole row opens this screen. */
  href?: string;
  /** Current state under the label (e.g. "Under review"). */
  note?: string;
  /** Shown under a done item that can still be opened, e.g. "Change". */
  editLabel?: string;
};

/**
 * ProgressSteps — goal-gradient checklist (aangan-ui §4). Callers start it with step 1 already done.
 * The bar fills with transform: scaleX (CSS transition, 300ms ease-out), never width.
 * A step with an href is always a link, done or not (done ones read "Change").
 */
export function ProgressSteps({ steps, className }: { steps: Step[]; className?: string }) {
  const t = useTranslations("progress");
  const done = steps.filter((s) => s.done).length;
  const ratio = steps.length ? done / steps.length : 0;
  return (
    <div className={cn("rounded-card bg-surface p-4 shadow-card", className)}>
      <p className="text-small font-semibold text-ink">{t("summary", { done, total: steps.length })}</p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-valuetext={t("summary", { done, total: steps.length })}
        className="mt-2 h-2.5 overflow-hidden rounded-pill bg-chip-neutral"
      >
        <div className="progress-fill h-full origin-left rounded-pill bg-marigold" style={{ "--fill": ratio } as CSSProperties} />
      </div>
      <ol className="mt-4 space-y-3">
        {steps.map((s) => (
          <li key={s.label} className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-pill border-[1.5px]",
                s.done ? "border-success bg-success text-white" : s.comingSoon ? "border-dashed border-ink-3/40 bg-chip-neutral" : "border-ink-3/40 bg-surface",
              )}
            >
              {s.done && <Check className="size-4" strokeWidth={3} aria-hidden />}
              <span className="sr-only">{s.done ? t("stepDone") : t("stepTodo")}</span>
            </span>
            {s.href ? (
              // Done items stay tappable: a host can always go back and change an answer (Aditya, 2 Dec).
              <Link href={s.href} prefetch={false} className="pressable -my-1 flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1">
                <span className="min-w-0 flex-1">
                  <span className={cn("block break-words text-body", s.done ? "text-ink-2" : "font-semibold text-brand")}>{s.label}</span>
                  {s.done && s.editLabel && <span className="mt-0.5 block text-small font-semibold text-brand">{s.editLabel}</span>}
                  {s.note && <span className="mt-0.5 block text-small text-ink-3">{s.note}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
              </Link>
            ) : (
              <span className="min-w-0">
                <span className={cn("block break-words text-body", s.done ? "text-ink-3 line-through decoration-ink-3/40" : s.comingSoon ? "text-ink-3" : "text-ink")}>
                  {s.label}
                </span>
                {s.note && <span className="mt-0.5 block text-small text-ink-3">{s.note}</span>}
                {s.comingSoon && (
                  <span className="mt-1 inline-block rounded-pill bg-chip-neutral px-2.5 py-0.5 text-small font-medium text-ink-3">{s.comingSoon}</span>
                )}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
