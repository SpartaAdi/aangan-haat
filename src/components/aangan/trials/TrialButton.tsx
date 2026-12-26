"use client";

import { useEffect, useState, type ReactNode } from "react";
import { onTap } from "@/lib/on-tap";
import type { TrialSheetProps } from "./TrialSheet";

const TrialSheet = onTap<TrialSheetProps>(() => import("./TrialSheet").then((m) => m.TrialSheet));

/**
 * S10 · "Book free trial", with the day under it. R3a: the sheet opens for everybody, signed in or not, and is fetched as
 * the finger comes down (0.3 s on the slow test phone, ★ R1-b). It is a link: a tap before the page's code has arrived
 * goes the old way, through sign-in, and comes back with the sheet open (?trial=1).
 */
export function TrialButton({ href, autoOpen, sheet, children }: { href: string; autoOpen: boolean; sheet: Omit<TrialSheetProps, "open" | "onOpenChange">; children: ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(autoOpen ? true : null); // null = never opened, nothing loaded
  useEffect(() => {
    if (!autoOpen) return;
    // Open once: Back or a reload doesn't bring the sheet again.
    const u = new URL(window.location.href);
    u.searchParams.delete("trial");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  }, [autoOpen]);
  return (
    <>
      <a
        href={href}
        onPointerDown={TrialSheet.warm}
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className="pressable flex min-h-[60px] min-w-0 flex-1 basis-40 flex-col items-center justify-center rounded-card bg-brand px-3 py-2 text-center font-semibold text-white"
        data-testid="trial-book"
      >
        {children}
      </a>
      {open !== null && <TrialSheet {...sheet} open={open} onOpenChange={setOpen} />}
    </>
  );
}
