"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type HostTab = { key: "today" | "page" | "more"; href: string; label: string; icon: ReactNode };

/** Which host tab a path belongs to. Today covers attendance; More is Profile for now (S6a). */
export function hostTabFor(path: string): HostTab["key"] | null {
  if (path.startsWith("/host/today") || path.startsWith("/host/attendance")) return "today";
  if (path === "/profile" || path.startsWith("/profile/")) return "more";
  if (path === "/host" || path.startsWith("/host/")) return "page";
  return null;
}

export function HostNavLinks({ label, tabs }: { label: string; tabs: HostTab[] }) {
  const active = hostTabFor(usePathname());
  return (
    <nav aria-label={label} className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface" data-testid="host-nav">
      <ul className="mx-auto grid max-w-lg grid-cols-3">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              href={tab.href}
              prefetch={false}
              aria-current={active === tab.key ? "page" : undefined}
              data-testid={`host-tab-${tab.key}`}
              className={cn(
                "nav-tab pressable flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-micro",
                active === tab.key ? "font-bold text-brand" : "font-medium text-ink-3",
              )}
            >
              {tab.icon}
              <span className="text-center leading-tight break-words">{tab.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
