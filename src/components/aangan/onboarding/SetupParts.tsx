import type { ReactNode } from "react";
import type { CategoryKey } from "@/design/tokens";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CategoryIcon, categoryClasses } from "../CategoryIcon";

/** R4a · the small pieces every set-up screen is made of. No text of their own and no script. */

export const boxClass = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger";

/**
 * "Your page so far": grows on top from screen 2 on. Its height is kept from the start (one line for the name, one for
 * the facts), so nothing below it moves while someone types.
 */
export function PageSoFar({ category, over, name, empty, facts }: { category: CategoryKey; over: string; name: string; empty: string; facts: string[] }) {
  const c = categoryClasses[category];
  return (
    <section className="flex items-start gap-3 rounded-card bg-surface p-3 shadow-card" data-testid="page-so-far">
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-chip", c.tint, c.ink)}>
        <CategoryIcon category={category} className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-small leading-tight text-ink-3">{over}</p>
        <p className={cn("mt-0.5 line-clamp-2 break-words font-display text-h2 leading-snug", name ? "text-ink" : "text-ink-3")}>{name || empty}</p>
        <p className="min-h-[1.5em] break-words text-small text-ink-2">{facts.join(" · ")}</p>
      </div>
    </section>
  );
}

/** One question with its answers. What is missing or wrong stands right under it, and `Next` scrolls here (data-need). */
export function Ask({ need, label, htmlFor, note, problem, children, className }: { need: string; label: string; htmlFor?: string; note?: ReactNode; problem?: string | null; children: ReactNode; className?: string }) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div data-need={need} className={cn("scroll-mt-20", className)} {...(htmlFor ? {} : { role: "group", "aria-label": label })}>
      <Label {...(htmlFor ? { htmlFor } : { "aria-hidden": true })} className="block text-body font-semibold text-ink">
        {label}
      </Label>
      <div className="mt-2">{children}</div>
      {problem ? (
        <p role="alert" className="mt-1.5 break-words text-small font-semibold text-danger" data-testid={`need-${need}`}>
          {problem}
        </p>
      ) : (
        note && <p className="mt-1.5 break-words text-small text-ink-3">{note}</p>
      )}
    </div>
  );
}

/** The bar at the bottom edge: one button, and under it one quiet line or "Later". */
export function SetupFoot({ label, ready, busy = false, onNext, later, note, problem, testId = "setup-next" }: { label: string; ready: boolean; busy?: boolean; onNext: () => void; later?: { label: string; onClick: () => void }; note?: string; problem?: string | null; testId?: string }) {
  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3">
      <div className="mx-auto max-w-lg">
        {problem && (
          <p role="alert" className="mb-2 break-words text-small font-semibold text-danger" data-testid="setup-problem">
            {problem}
          </p>
        )}
        <Button onClick={onNext} aria-disabled={!ready || busy} aria-busy={busy} data-testid={testId}>
          {label}
        </Button>
        {later && (
          <button type="button" onClick={later.onClick} className="pressable mx-auto mt-1 flex min-h-11 items-center px-4 text-body font-semibold text-brand" data-testid="setup-later">
            {later.label}
          </button>
        )}
        {note && <p className="mt-2 text-center text-small text-ink-3">{note}</p>}
      </div>
    </div>
  );
}

/** Next was tapped too early: show the first thing that is missing, and put the finger's next tap there. */
export function showNeed(need: string) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-need="${need}"]`);
    el?.scrollIntoView({ block: "center" });
    el?.querySelector<HTMLElement>("input:not([type=file]), textarea, button")?.focus({ preventScroll: true });
  });
}
