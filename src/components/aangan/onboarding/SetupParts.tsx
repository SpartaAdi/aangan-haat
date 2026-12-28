import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** R4a · the small pieces every set-up screen is made of. No text of their own and no script. */

export const boxClass = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger";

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
