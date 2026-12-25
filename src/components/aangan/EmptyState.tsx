import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  body?: string;
  /** The first is the one sentence under the headline; the others stand small under the button. */
  tips?: string[];
  cta?: { label: string; onClick?: () => void; href?: string };
  /** A quieter text link under the button (S9c: "Mark another day" under "Add a class today"). */
  more?: { label: string; href: string; testId?: string };
  /** S10b: a quieter second choice right under the main button ("Add Sat every week instead"). */
  alt?: { label: string; href: string; testId?: string };
  className?: string;
};

/**
 * EmptyState — a small sign, one sentence, one thing to do (R1, PLAN.md part 12: never a blank box, never a sad face).
 * The first tip is that sentence. What else is good to know stands small under the button, so the button is seen first.
 */
export function EmptyState({ icon, title, body, tips = [], cta, alt, more, className }: EmptyStateProps) {
  const [lead, ...rest] = body ? [body, ...tips] : tips;
  return (
    <section className={cn("rounded-card bg-surface px-5 pt-7 pb-6 text-center shadow-card", className)}>
      <div aria-hidden className="mx-auto grid size-14 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-7">
        {icon}
      </div>
      <h2 className="mt-4 text-balance break-words font-display text-h1 text-ink">{title}</h2>
      {lead && <p className="mx-auto mt-1.5 max-w-sm text-pretty break-words text-body text-ink-2">{lead}</p>}
      {cta &&
        (cta.href ? (
          <Button asChild className="mt-5">
            <a href={cta.href} data-testid="empty-cta">{cta.label}</a>
          </Button>
        ) : (
          <Button className="mt-5" onClick={cta.onClick}>
            {cta.label}
          </Button>
        ))}
      {alt && (
        <a href={alt.href} data-testid={alt.testId} className="pressable mt-1 flex min-h-11 items-center justify-center break-words text-small font-semibold text-ink-2 underline underline-offset-4">
          {alt.label}
        </a>
      )}
      {more && (
        <a href={more.href} data-testid={more.testId} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
          {more.label}
        </a>
      )}
      {rest.map((tip) => (
        <p key={tip} className="mx-auto mt-3 max-w-sm text-pretty break-words text-small text-ink-3">
          {tip}
        </p>
      ))}
    </section>
  );
}
