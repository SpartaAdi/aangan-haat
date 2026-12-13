import { Bookmark, CalendarCheck, Home, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ResidentNavLinks } from "./ResidentNavLinks";

/**
 * Resident bottom nav (DESIGN.md §4): 4 tabs, neutral chrome; active = filled icon + brand + bold label.
 * Lives in the (resident) layout so it stays on screen while the next page loads. Icons render on the
 * server; the small client part only marks the active tab.
 */
export async function ResidentNav() {
  const t = await getTranslations("nav");
  const iconClass = "size-6";
  return (
    <ResidentNavLinks
      label={t("label")}
      tabs={[
        { href: "/", label: t("home"), icon: <Home className={iconClass} aria-hidden /> },
        { href: "/saved", label: t("saved"), icon: <Bookmark className={iconClass} aria-hidden /> },
        { href: "/activities", label: t("activities"), icon: <CalendarCheck className={iconClass} aria-hidden /> },
        { href: "/profile", label: t("profileN"), icon: <UserRound className={iconClass} aria-hidden /> },
      ]}
    />
  );
}
