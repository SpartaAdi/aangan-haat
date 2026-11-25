import { Bookmark, CalendarCheck, Home, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", key: "home", Icon: Home },
  { href: "/saved", key: "saved", Icon: Bookmark },
  { href: "/activities", key: "activities", Icon: CalendarCheck },
  { href: "/profile", key: "profile", Icon: UserRound },
] as const;

export type ResidentTab = (typeof TABS)[number]["key"];

/**
 * Resident bottom nav (DESIGN.md §4): 4 tabs, neutral chrome; active = filled icon + brand + bold label.
 * Server component (each page says which tab it is), so no icon code ships to the phone for it.
 */
export async function ResidentNav({ active }: { active: ResidentTab }) {
  const t = await getTranslations("nav");
  return (
    <nav aria-label={t("label")} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map(({ href, key, Icon }) => {
          const on = key === active;
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn("pressable flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-micro", on ? "font-bold text-brand" : "font-medium text-ink-3")}
              >
                <Icon className={cn("size-6", on && "fill-brand-tint")} strokeWidth={on ? 2.4 : 2} aria-hidden />
                <span className="text-center leading-tight break-words">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
