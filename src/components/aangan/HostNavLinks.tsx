"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type HostTab = { key: "today" | "page" | "more"; href: string; label: string; icon: ReactNode };

/** Which host tab a path belongs to. Today covers attendance, fees and messages (Today's three tiles); More is Profile for now (S6a, S7d, S8). */
export function hostTabFor(path: string): HostTab["key"] | null {
  if (path.startsWith("/host/today") || path.startsWith("/host/attendance") || path.startsWith("/host/fees") || path.startsWith("/host/message")) return "today";
  if (path === "/profile" || path.startsWith("/profile/")) return "more";
  if (path === "/host" || path.startsWith("/host/")) return "page";
  return null;
}

/**
 * S7d: the host bar shows on every host screen except the task screens that already pin their own action bar,
 * where two stacked bars would crowd a small phone: Mark attendance, Add students, Edit batch, New batch, Change
 * time. Those keep their ← back. (Tell parents, /host/attendance/[batch]/[date]/tell, does show the bar.)
 */
export function hostNavHiddenOn(path: string): boolean {
  return (
    /^\/host\/attendance\/[^/]+\/[^/]+\/?$/.test(path) ||
    /^\/host\/batches\/new\/?$/.test(path) ||
    /^\/host\/batches\/[^/]+\/(add|edit|time)\/?$/.test(path)
  );
}

/** The bar's real height (safe area and Bigger text included) for screens that pin a bar above it. */
const HEIGHT_VAR = "--host-nav-h";

export function HostNavLinks({ label, tabs, spacer = false }: { label: string; tabs: HostTab[]; spacer?: boolean }) {
  const path = usePathname();
  const active = hostTabFor(path);
  const hidden = hostNavHiddenOn(path);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current;
    if (hidden || !el) return;
    const root = document.documentElement.style;
    const set = () => root.setProperty(HEIGHT_VAR, `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty(HEIGHT_VAR);
    };
  }, [hidden]);
  if (hidden) return null;
  return (
    <>
      {/* Host screens: room at the end of the page so the last thing on it is never under the bar. */}
      {spacer && <div aria-hidden className="h-(--host-nav-h) print:hidden" data-testid="host-nav-spacer" />}
      <nav
        ref={nav}
        aria-label={label}
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface print:hidden"
        data-testid="host-nav"
        data-host-nav
      >
        <ul className="mx-auto grid max-w-lg grid-cols-3">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <Link
                href={tab.href}
                prefetch={false}
                aria-current={active === tab.key ? "page" : undefined}
                data-testid={`host-tab-${tab.key}`}
                className={cn(
                  "nav-tab pressable flex min-h-14 flex-col items-center justify-start gap-0.5 px-1 pt-2 text-micro",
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
    </>
  );
}
