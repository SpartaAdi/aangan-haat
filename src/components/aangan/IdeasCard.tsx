import { ChevronRight, Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * S9c V-8: ideas and kits as a real card near the top (host Today before the page is live, Tips), with one line of why.
 * R3b: residents have it as one row of Profile (AccountRows).
 */
export async function IdeasCard({ host = false, className }: { host?: boolean; className?: string }) {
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
    </section>
  );
}
