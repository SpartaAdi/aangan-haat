import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { loadAccount } from "@/lib/auth/account";
import { isClassHostView } from "@/lib/host/load";

/**
 * S7d · the host bar (Today · Your page · More) on every host screen, drawn once here so it stays put between taps
 * (Aditya, 11 Dec). Class hosts in host view only (S9b), as before (S6a: Today exists only for class pages; S6c: any class page among
 * her pages). The bar hides itself on the five task screens with their own pinned action bar (HostNavLinks).
 */
export default async function HostLayout({ children }: { children: ReactNode }) {
  // S9b: in host view only. In resident view the page screens (reached from Profile → Your page) show no bar, so a
  // host screen never wears resident chrome and the host bar never shows in resident view.
  const account = await loadAccount().catch(() => null);
  const hasClass = await isClassHostView(account?.profile.last_mode);
  return (
    <>
      {children}
      {hasClass && <HostNav spacer />}
    </>
  );
}
