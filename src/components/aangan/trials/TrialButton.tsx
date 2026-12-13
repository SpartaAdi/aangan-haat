"use client";

import { CalendarPlus } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { TrialSheetProps } from "./TrialSheet";

// S9d pattern: the sheet (Vaul + form) is its own chunk, fetched when the button is pressed, then mounted closed.
const TrialSheet = dynamic(() => import("./TrialSheet").then((m) => m.TrialSheet), { ssr: false });
const loadSheet = () => import("./TrialSheet");

const big = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white shadow-card";

/**
 * S10 · "Book free trial · Thu 4:30 PM". A guest goes to sign in and comes back with the sheet open (?trial=1).
 */
export function TrialButton({ label, signInHref, autoOpen, sheet }: {
  label: string;
  /** Guests: sign in first, back to this page with the sheet open. */
  signInHref: string | null;
  autoOpen: boolean;
  sheet: Omit<TrialSheetProps, "open" | "onOpenChange">;
}) {
  const [open, setOpen] = useState<boolean | null>(null); // null = sheet code not loaded yet
  const warm = () => void loadSheet().then(() => setOpen((o) => o ?? false), () => {});
  useEffect(() => {
    if (!autoOpen || signInHref) return;
    // Back from sign-in / add mobile: open the sheet once, and drop ?trial=1 so Back or a reload doesn't reopen it.
    void loadSheet().then(() => setOpen(true), () => {});
    const u = new URL(window.location.href);
    u.searchParams.delete("trial");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  }, [autoOpen, signInHref]);

  if (signInHref)
    return (
      <a href={signInHref} className={big} data-testid="trial-book">
        <CalendarPlus className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </a>
    );
  return (
    <>
      <button type="button" onPointerDown={warm} onClick={() => setOpen(true)} className={big} data-testid="trial-book">
        <CalendarPlus className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {open !== null && <TrialSheet {...sheet} open={open} onOpenChange={setOpen} />}
    </>
  );
}
