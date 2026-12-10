import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { ResidentNav } from "@/components/aangan/ResidentNav";
import { loadAccount } from "@/lib/auth/account";
import { isClassHostView } from "@/lib/host/load";

/**
 * Home, Saved, My activities, Profile share the bottom nav, which stays put between taps.
 * In host view with a class page the host bar (Today · Your page · More) shows instead: More = Profile (S6a).
 */
export default async function ResidentLayout({ children }: { children: ReactNode }) {
  const account = await loadAccount().catch(() => null);
  const host = await isClassHostView(account?.profile.last_mode);
  return (
    <>
      {children}
      {host ? <HostNav /> : <ResidentNav />}
    </>
  );
}
