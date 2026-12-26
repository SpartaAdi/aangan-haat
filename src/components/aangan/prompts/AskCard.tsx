import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * R1 · The slim card for the one question a visit may ask (PLAN.md §12): an icon, one question, one quiet line,
 * and at most two answers in one row. Never red, never over anything, never for consent or safety.
 */
export function AskCard({ icon, title, note, children, className, ...rest }: { icon: ReactNode; title: ReactNode; note?: ReactNode; children?: ReactNode; className?: string; "data-testid"?: string; "data-phase"?: string }) {
  return (
    <section {...rest} aria-live="polite" className={cn("swap-in rounded-card bg-surface p-4 shadow-card", className)}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-body-strong text-ink">{title}</p>
          {note && <p className="mt-0.5 break-words text-small text-ink-2">{note}</p>}
          {children && <div className="-mb-2 mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">{children}</div>}
        </div>
      </div>
    </section>
  );
}

/** Yes = a small solid button; No = a plain word beside it. Both 44 px high, so neither is hard to hit. */
export const askYes = "pressable inline-flex min-h-11 items-center justify-center rounded-card bg-brand px-4 py-2 text-center text-body leading-tight font-semibold text-white disabled:bg-line disabled:text-ink-2";
export const askNo = "pressable inline-flex min-h-11 items-center justify-center text-body font-semibold text-ink-2 underline underline-offset-4";
