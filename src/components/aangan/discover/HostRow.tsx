import { ChevronRight, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/**
 * R3a · the one door on Home for a neighbour who isn't a host yet (PLAN.md §7). It opens the same set-up as before.
 * R5b (Aditya, 31 Dec 2026): not among the listings any more, where it looked like one. One light violet strip as wide
 * as the list, below the last listing and above "Need help?", on a phone and on a computer.
 * F3 (A9): "Ideas and kits" is linked from here too: a second, quiet line inside the same strip, for the neighbour who
 * would like to run something and doesn't know what yet.
 */
export async function HostRow() {
  const t = await getTranslations("home");
  return (
    <div className="rounded-card bg-brand-tint">
      <Link href="/onboarding/host?s=1" prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-brand-tint px-4 py-3" data-testid="host-row">
        <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-surface text-brand">
          <Store className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink">{t("hostRowTitle")}</span>
          <span className="block text-small text-ink-2">{t("hostRowBody")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </Link>
      <Link href="/ideas" prefetch={false} className="pressable -mt-1 flex min-h-11 items-center pr-4 pb-1 pl-17 text-small font-semibold text-brand underline underline-offset-4" data-testid="host-row-ideas">
        {t("hostRowIdeas")}
      </Link>
    </div>
  );
}
