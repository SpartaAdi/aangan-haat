import { ChevronRight, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** R3a · the one door on Home for a neighbour who isn't a host yet (PLAN.md §7). It opens the same set-up as before. */
export async function HostRow() {
  const t = await getTranslations("home");
  return (
    <Link href="/onboarding/host?s=1" prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card border-[1.5px] border-line bg-surface px-4 py-3" data-testid="host-row">
      <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
        <Store className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink">{t("hostRowTitle")}</span>
        <span className="block text-small text-ink-2">{t("hostRowBody")}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
