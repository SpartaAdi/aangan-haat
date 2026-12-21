import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { blockOldWording } from "@/lib/auth/guard";
import { hostAgreementNeeded } from "@/lib/host/agreement";
import { isClassHostView } from "@/lib/host/load";
import { PATH_HEADER } from "@/lib/perf/speed";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S7d · the host bar (Today · Your page · More) on every host screen, drawn once here so it stays put between taps
 * (Aditya, 11 Dec). Class hosts in host view only (S9b), as before (S6a: Today exists only for class pages; S6c: any class page among
 * her pages). The bar hides itself on the five task screens with their own pinned action bar (HostNavLinks).
 */
export default async function HostLayout({ children }: { children: ReactNode }) {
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
  const hasClass = await isClassHostView(account?.profile.last_mode);
  return (
    <>
      {children}
      {hasClass && <HostNav spacer />}
    </>
  );
}
