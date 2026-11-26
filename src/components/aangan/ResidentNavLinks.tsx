"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ResidentNavLinks({ label, tabs }: { label: string; tabs: Array<{ href: string; label: string; icon: ReactNode }> }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "nav-tab pressable flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-micro",
                  active ? "font-bold text-brand" : "font-medium text-ink-3",
                )}
              >
                {tab.icon}
                <span className="text-center leading-tight break-words">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
