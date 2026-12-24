import { ArrowLeftRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { switchMode } from "@/app/onboarding/actions";
import type { Account } from "@/lib/auth/account";

/**
 * Redesign R1 (PLAN.md §7) · every host's pill in the top bar of a tab. It names the OTHER side ("Resident" while you
 * host) and one tap goes there. A real form with the same action as "Switch to … view" in Profile and More, so it also
 * works before the page's scripts have loaded.
 */
export async function ModePill({ account }: { account: Account | null }) {
  if (!account?.profile.roles.includes("host")) return null;
  const t = await getTranslations("modePill");
  const to = account.profile.last_mode === "host" ? "resident" : "host";
  return (
    <form action={switchMode.bind(null, to)}>
      <button
        type="submit"
        aria-label={t(to === "host" ? "labelToHost" : "labelToResident")}
        className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-pill border-[1.5px] border-line bg-surface px-3 text-small font-semibold whitespace-nowrap text-ink"
        data-testid="mode-pill"
        data-to={to}
      >
        <ArrowLeftRight className="size-4 shrink-0" aria-hidden />
        {t(to)}
      </button>
    </form>
  );
}
