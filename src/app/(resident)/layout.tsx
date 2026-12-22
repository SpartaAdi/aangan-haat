import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { ResidentNav } from "@/components/aangan/ResidentNav";
import { loadAccount } from "@/lib/auth/account";
import { hasHostToday } from "@/lib/host/load";

/**
 * Home, Saved, My activities, Profile share the bottom nav, which stays put between taps.
 * In host view, with a page that has a Today, the host bar (Today · Your page · More) shows instead.
 */
export default async function ResidentLayout({ children }: { children: ReactNode }) {
  const account = await loadAccount().catch(() => null);
  const host = await hasHostToday(account?.profile.last_mode);
  return (
    <>
      {children}
      {host ? <HostNav /> : <ResidentNav />}
    </>
  );
}
