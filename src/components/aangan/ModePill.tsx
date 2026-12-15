import { Repeat } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Account } from "@/lib/auth/account";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S10d Part C (3.13) · Host / Parent pill in the top bar, only for someone who is both a host and a parent (a child
 * linked to their account). Shows the view they're in; a tap opens the same switch as Profile (no new action).
 */
export async function ModePill({ account }: { account: Account | null }) {
  if (!account?.profile.roles.includes("host")) return null;
  const supabase = await createSupabaseServer();
  const { count } = await supabase.from("student").select("id", { count: "exact", head: true }).eq("parent_profile_id", account.session.userId).is("purged_at", null);
  if (!count) return null;
  const t = await getTranslations("modePill");
  const host = account.profile.last_mode === "host";
  return (
    <Link
      href="/profile#switch-view"
      prefetch={false}
      aria-label={t(host ? "labelHost" : "labelParent")}
      // 44 px tap area (aangan-ui), a smaller pill drawn inside it.
      className="pressable inline-flex min-h-11 items-center"
      data-testid="mode-pill"
      data-mode={host ? "host" : "parent"}
    >
      <span className="inline-flex min-h-8 items-center gap-1 rounded-pill border-[1.5px] border-brand/40 bg-brand-tint px-2.5 text-small font-semibold text-brand">
        <Repeat className="size-3.5 shrink-0" aria-hidden />
        {t(host ? "host" : "parent")}
      </span>
    </Link>
  );
}
