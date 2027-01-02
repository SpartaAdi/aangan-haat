import { withWords } from "@/i18n/words";
import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { blockOldWording } from "@/lib/auth/guard";
import { hostAgreementNeeded } from "@/lib/host/agreement";
import { hasHostToday } from "@/lib/host/load";
import { PATH_HEADER } from "@/lib/perf/speed";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S7d · the host bar (Today · Students, Orders, Jobs or People · My page · More) on every host screen, drawn once here so it stays put between taps
 * (Aditya, 11 Dec). In host view only (S9b), for a host with any open page that has a Today (hasHostToday). Screens with their own pinned button keep the bar under it (.above-host-nav).
 */
async function HostLayout({ children }: { children: ReactNode }) {
  // S9b: in host view only. In resident view the page screens (reached from Profile → Your page) show no bar, so a
  // host screen never wears resident chrome and the host bar never shows in resident view.
  // S12b: an older-wording account sees "We've updated our terms" first; a host with a live or paused page who
  // hasn't ticked the Host Agreement sees it once (the agreement screen itself excepted).
  const account = await blockOldWording();
  if (account?.profile.roles.includes("host")) {
    const path = (await headers()).get(PATH_HEADER) ?? "";
    if (path !== "/host/agreement" && (await hostAgreementNeeded(await createSupabaseServer()))) {
      redirect(`/host/agreement?next=${encodeURIComponent(path.startsWith("/host") ? path : "/host")}`);
    }
  }
  const bar = await hasHostToday(account?.profile.last_mode);
  return (
    <>
      {children}
      {bar && <HostNav spacer />}
    </>
  );
}

export default withWords("app/host/layout", HostLayout);
