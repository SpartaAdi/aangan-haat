import { CalendarCheck, Menu, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HostNavLinks } from "./HostNavLinks";

/**
 * Host bottom nav (DESIGN.md §4): Today · Your page · More. Class hosts only for now (S6a — Today exists only for
 * class pages). More opens Profile, which already holds Help, language, Bigger text and "Switch to resident view".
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
        { key: "more", href: "/profile", label: t("more"), icon: <Menu className={icon} aria-hidden /> },
      ]}
    />
  );
}
