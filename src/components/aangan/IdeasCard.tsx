import { ChevronRight, Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * S9c V-8: ideas and kits as a real card near the top (Profile for residents, Your page for hosts), with one line
 * of why — not a small row next to Terms. Residents without a page also get "Or set up your page now".
 */
export async function IdeasCard({ host = false, startLink = false, className }: { host?: boolean; startLink?: boolean; className?: string }) {
  const t = await getTranslations("ideas");
  return (
    <section className={cn("rounded-card bg-surface shadow-card", className)} data-testid="ideas-card">
      <Link href="/ideas" prefetch={false} className="pressable flex min-h-16 items-center gap-3 p-4" data-testid="ideas-row">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
          <Lightbulb className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body font-semibold text-ink">{host ? t("cardTitleHost") : t("cardTitle")}</span>
          <span className="block break-words text-small text-ink-2">{t("cardBody")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </Link>
      {startLink && (
        <Link href="/onboarding/host?s=1" prefetch={false} data-testid="start-page" className="pressable -mt-2 flex min-h-11 items-center px-4 pb-3 pl-[4.5rem] text-small font-semibold text-brand underline underline-offset-4">
          {t("cardStart")}
        </Link>
      )}
    </section>
  );
}
