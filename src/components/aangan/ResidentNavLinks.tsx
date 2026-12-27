"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ResidentNavLinks({ label, tabs }: { label: string; tabs: Array<{ href: string; label: string; icon: ReactNode }> }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="pb-nav fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface">
      <ul className="mx-auto grid max-w-lg grid-cols-3">
        {tabs.map((tab) => {
          // Saved is opened from Home and belongs to it.
          const active = tab.href === "/" ? path === "/" || path === "/saved" : path.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "nav-tab pressable flex min-h-14.5 flex-col items-center justify-start gap-px px-1 pt-1.5 text-micro",
                  active ? "font-bold text-brand" : "font-semibold text-ink-2",
                )}
              >
                <span aria-hidden>{tab.icon}</span>
                <span className="text-center leading-tight break-words">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
