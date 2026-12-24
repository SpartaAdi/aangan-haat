import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  body?: string;
  /** 2–3 helpful suggestions (aangan-ui §4). */
  tips?: string[];
  cta?: { label: string; onClick?: () => void; href?: string };
  /** A quieter text link under the button (S9c: "Mark another day" under "Add a class today"). */
  more?: { label: string; href: string; testId?: string };
  /** S10b: a quieter second choice right under the main button ("Add Sat every week instead"). */
  alt?: { label: string; href: string; testId?: string };
  className?: string;
};

/** EmptyState — icon + headline + 2–3 tips + one CTA. Never a dead end. */
export function EmptyState({ icon, title, body, tips = [], cta, alt, more, className }: EmptyStateProps) {
  return (
    <section className={cn("rounded-card bg-surface px-5 py-7 text-center shadow-card", className)}>
      <div aria-hidden className="mx-auto grid size-16 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-8">
        {icon}
      </div>
      <h2 className="mt-4 font-display text-h1 text-ink">{title}</h2>
      {body && <p className="mx-auto mt-1.5 max-w-sm text-body text-ink-2">{body}</p>}
      {tips.length > 0 && (
        <ul className="mx-auto mt-4 max-w-sm space-y-2 text-left">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2.5 text-small text-ink-2">
              <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-pill bg-field" />
              <span className="min-w-0 break-words">{tip}</span>
            </li>
          ))}
        </ul>
      )}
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
    </section>
  );
}
