import type { ReactNode } from "react";
import { HostNav } from "@/components/aangan/HostNav";
import { loadMyPagesOnce } from "@/lib/host/load";

/**
 * S7d · the host bar (Today · Your page · More) on every host screen, drawn once here so it stays put between taps
 * (Aditya, 11 Dec). Class hosts only, as before (S6a: Today exists only for class pages; S6c: any class page among
 * her pages). The bar hides itself on the five task screens with their own pinned action bar (HostNavLinks).
 */
export default async function HostLayout({ children }: { children: ReactNode }) {
  const hasClass = (await loadMyPagesOnce()).some((p) => p.type === "class" && !p.closed_at);
  return (
    <>
      {children}
      {hasClass && <HostNav spacer />}
    </>
  );
}
