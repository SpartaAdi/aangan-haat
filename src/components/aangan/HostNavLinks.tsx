"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type HostTab = { key: "today" | "people" | "page" | "more"; href: string; label: string; icon: ReactNode };

/**
 * Which host tab a path belongs to (R2a: four tabs). People = her students, orders or jobs. Today covers what its three
 * big actions and "Waiting for you" open: attendance, fees and payments, messages, trials. More = host More (S-IA) and
 * the screens only it opens; /profile itself is the resident Profile, not More. Every other host screen is My page.
 */
const PEOPLE = /^\/host\/(students|batches|food\/orders|food\/tiffin|catalog\/jobs)(\/|$)/;
const TODAY = /^\/host\/(today|attendance|fees|message|trials|food\/payments|food\/message|catalog\/payments|catalog\/share)(\/|$)/;
const MORE = /^\/(host\/(more|tips|families|campaigns|events\/clubhouse)(\/|$)|profile\/)/;
export function hostTabFor(path: string): HostTab["key"] | null {
  if (TODAY.test(path)) return "today";
  if (PEOPLE.test(path)) return "people";
  if (MORE.test(path)) return "more";
  return /^\/host(\/|$)/.test(path) ? "page" : null;
}

/**
 * S10d (replaces S7d's X11 rule): the host bar shows on every host screen, always. It steps aside only while the
 * keyboard is open (a text field has focus, or the visible area shrinks by a keyboard's height), so typing never has
 * two bars over it. Screens that pin their own Save bar sit it just above the host bar (.above-host-nav).
 * R4b: from 1024 px the same bar stands on the left (src/app/wide.css), and nothing hides it.
 */
const TYPING = "input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range]),textarea,[contenteditable=true]";

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    const d = document;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let down = false;
    const typing = () => d.activeElement?.matches(TYPING);
    // V2a Part 0: the bar never comes back while a finger is down (it would land under it and take the tap).
    // R4b: beside the page (a wide screen) the tabs are never in the way of typing.
    const check = () => {
      const open = innerWidth < 1024 && (typing() || (!!vv && innerHeight - vv.height > 150));
      if (open || !down) setOpen(open);
    };
    // Leaving a field, or tapping a checkbox after typing (which focuses it): come back 300 ms after the finger
    // lifts, so the tap finishes on what it started on.
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(check, 300);
    };
    const on = (e: Event) => {
      if (e.type[0] == "p") down = e.type == "pointerdown";
      if (e.type == "focusin" && typing()) check();
      else if (!down) later();
    };
    const evs = ["focusin", "focusout", "pointerdown", "pointerup", "pointercancel"];
    check(); // a field already focused before this script ran
    for (const ev of evs) d.addEventListener(ev, on, true);
    vv?.addEventListener("resize", later);
    return () => {
      clearTimeout(timer);
      for (const ev of evs) d.removeEventListener(ev, on, true);
      vv?.removeEventListener("resize", later);
    };
  }, []);
  return open;
}

/** The bar's real height (safe area and Bigger text included) for screens that pin a bar above it. */
const HEIGHT_VAR = "--host-nav-h";

export function HostNavLinks({ label, tabs, spacer = false }: { label: string; tabs: HostTab[]; spacer?: boolean }) {
  const path = usePathname();
  const active = hostTabFor(path);
  // Typing: the bar slides out of sight but keeps its place, so nothing on the screen moves under a finger.
  const typing = useKeyboardOpen();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const root = document.documentElement.style;
    const set = () => root.setProperty(HEIGHT_VAR, `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty(HEIGHT_VAR);
    };
  }, []);
  return (
    <>
      {/* Host screens: room at the end of the page so the last thing on it is never under the bar. */}
      {spacer && <div aria-hidden className="h-(--host-nav-h) print:hidden" data-testid="host-nav-spacer" />}
      <nav
        ref={nav}
        aria-label={label}
        className={cn(
          "pb-nav fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface transition-transform duration-200 ease-out motion-reduce:transition-none print:hidden",
          typing && "invisible translate-y-full",
        )}
        data-testid="host-nav"
        data-typing={typing ? "1" : undefined}
        inert={typing}
        data-host-nav
      >
        <ul className={cn("mx-auto grid max-w-lg", tabs.length > 3 ? "grid-cols-4" : "grid-cols-3")}>
          {tabs.map((tab) => (
            <li key={tab.key}>
              <Link
                href={tab.href}
                prefetch={false}
                aria-current={active === tab.key ? "page" : undefined}
                data-testid={`host-tab-${tab.key}`}
                className={cn(
                  "nav-tab pressable flex min-h-14.5 flex-col items-center justify-start gap-px px-1 pt-1.5 text-micro",
                  active === tab.key ? "font-bold text-brand" : "font-semibold text-ink-2",
                )}
              >
                <span aria-hidden>{tab.icon}</span>
                <span className="text-center leading-tight break-words">{tab.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
