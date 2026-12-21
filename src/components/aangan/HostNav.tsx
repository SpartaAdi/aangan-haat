import { CalendarCheck, Menu, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HostNavLinks } from "./HostNavLinks";

/**
 * Host bottom nav (DESIGN.md §4): Today · Your page · More. Class hosts only for now (S6a — Today exists only for
 * class pages). More opens host More (/host/more, S-IA build): the host's grouped screen, with the account rows Profile also has.
 * S7d: drawn once by the host layout (spacer = room at the end of each host screen) and by the resident layout
 * (whose screens already leave that room).
 */
export async function HostNav({ spacer = false }: { spacer?: boolean } = {}) {
  const t = await getTranslations("hostNav");
  const icon = "size-6";
  return (
    <HostNavLinks
      label={t("label")}
      spacer={spacer}
      tabs={[
        { key: "today", href: "/host/today", label: t("today"), icon: <CalendarCheck className={icon} aria-hidden /> },
        { key: "page", href: "/host", label: t("page"), icon: <Store className={icon} aria-hidden /> },
        { key: "more", href: "/host/more", label: t("more"), icon: <Menu className={icon} aria-hidden /> },
      ]}
    />
  );
}
