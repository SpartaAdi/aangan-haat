import { Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";

/**
 * S13a Part 5 · one growth tip: title + up to 2 lines, "More" opens the rest. Plain <details>: no JavaScript.
 * Tips are written by Aangan and published by an admin; they never carry a number or a claim about earnings.
 */
export async function TipCard({ title, body, label }: { title: string; body: string; label?: string }) {
  const t = await getTranslations("insights");
  return (
    <details className="group rounded-card bg-surface p-4 shadow-card" data-testid="tip-card">
      <summary className="pressable flex cursor-pointer list-none gap-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
          <Lightbulb className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          {label && <span className="block text-micro uppercase tracking-micro text-ink-3">{label}</span>}
          <span className="block break-words text-body-strong text-ink">{title}</span>
          <span className="mt-0.5 line-clamp-2 block break-words text-body text-ink-2 group-open:line-clamp-none" data-testid="tip-body">
            {body}
          </span>
          <span className="mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            <span className="group-open:hidden">{t("tipMore")}</span>
            <span className="hidden group-open:inline">{t("tipLess")}</span>
          </span>
        </span>
      </summary>
    </details>
  );
}
