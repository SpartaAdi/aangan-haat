"use client";

import { Bookmark, CalendarCheck, Home, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", key: "home", Icon: Home },
  { href: "/saved", key: "saved", Icon: Bookmark },
  { href: "/activities", key: "activities", Icon: CalendarCheck },
  { href: "/profile", key: "profile", Icon: UserRound },
] as const;

/** Resident bottom nav (DESIGN.md §4): 4 tabs, neutral chrome; active = filled icon + brand + bold label. */
export function ResidentNav() {
  const t = useTranslations("nav");
  const path = usePathname();
  return (
    <nav aria-label={t("label")} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map(({ href, key, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("pressable flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-micro", active ? "font-bold text-brand" : "font-medium text-ink-3")}
              >
                <Icon className={cn("size-6", active && "fill-brand-tint")} strokeWidth={active ? 2.4 : 2} aria-hidden />
                <span className="text-center leading-tight break-words">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
