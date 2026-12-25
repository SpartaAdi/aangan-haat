import { CalendarCheck, ClipboardList, Menu, Store, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { loadMyPagesOnce } from "@/lib/host/load";
import { workTab } from "@/lib/host/work";
import { HostNavLinks, type HostTab } from "./HostNavLinks";

/**
 * Host bottom nav (DESIGN.md §4): Today · Students (Orders, Jobs or People) · My page · More. The second tab carries the
 * word for what she runs (R2a, workTab). For hosts with a page that has a Today (hasHostToday).
 * S7d: drawn once by the host layout (spacer = room at the end of each host screen) and by the resident layout
 * (whose screens already leave that room).
 */
export async function HostNav({ spacer = false }: { spacer?: boolean } = {}) {
  const [t, pages] = await Promise.all([getTranslations("hostNav"), loadMyPagesOnce()]);
  const icon = "size-6";
  const work = workTab(pages);
  const tabs: HostTab[] = [{ key: "today", href: "/host/today", label: t("today"), icon: <CalendarCheck className={icon} aria-hidden /> }];
  if (work) {
    const Icon = work.word === "students" || work.word === "people" ? Users : ClipboardList;
    tabs.push({ key: "people", href: work.href, label: t(work.word), icon: <Icon className={icon} aria-hidden /> });
  }
  tabs.push(
    { key: "page", href: "/host", label: t("page"), icon: <Store className={icon} aria-hidden /> },
    { key: "more", href: "/host/more", label: t("more"), icon: <Menu className={icon} aria-hidden /> },
  );
  return <HostNavLinks label={t("label")} spacer={spacer} tabs={tabs} />;
}
