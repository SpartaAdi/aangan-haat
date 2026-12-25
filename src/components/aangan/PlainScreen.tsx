import type { ReactNode } from "react";

/**
 * R1 · the screens nobody plans to see (error, no internet, page not here): one look for all of them. A sign, what
 * happened, one thing to do, and a quiet way on. No card, no sad face, nothing to read twice.
 */
export function PlainScreen({ icon, title, body, children, testId }: { icon: ReactNode; title: string; body: string; children: ReactNode; testId?: string }) {
  return (
    <main className="step-enter mx-auto flex min-h-[70svh] max-w-sm flex-col justify-center px-4 pt-6 pb-nav text-center" data-testid={testId}>
      <div aria-hidden className="mx-auto grid size-16 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-8">
        {icon}
      </div>
      <h1 className="mt-5 text-balance break-words font-display text-h1 text-ink">{title}</h1>
      <p className="mt-2 text-pretty break-words text-body text-ink-2">{body}</p>
      <div className="mt-6 space-y-1">{children}</div>
    </main>
  );
}

/** The quiet way on, under the button. */
export const quietLink = "pressable inline-flex min-h-11 items-center px-3 text-body font-semibold text-brand underline underline-offset-4";
