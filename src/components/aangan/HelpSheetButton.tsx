"use client";

import { useState, type ReactNode } from "react";
import { onTap } from "@/lib/on-tap";

// The sheet (Vaul, its words and links) starts downloading when the button is pressed, never on load.
const Sheet = onTap(() => import("./HelpSheet").then((m) => m.HelpSheet));

/**
 * One way into help (Aditya, 4 Dec): "Need help?" opens a sheet with the ways to reach Aangan, WhatsApp first.
 * S9c V-3: Home and Profile use it with `write={false}`: two choices, WhatsApp Aditya · Email us.
 * R3b: what stands on the button (icon, words, look) comes ready from the server (NeedHelp.tsx).
 */
export function HelpSheetButton({ children, className, ...sheet }: { children: ReactNode; className: string; whatsappHref: string; email: string; /** Show "Write to Aangan in the app" (Your page). */ write: boolean }) {
  const [open, setOpen] = useState<boolean | null>(null); // null = never opened
  return (
    <>
      <button type="button" onPointerDown={Sheet.warm} onClick={() => setOpen(true)} data-testid="need-help" data-help className={className}>
        {children}
      </button>
      {open !== null && <Sheet {...sheet} open={open} onOpenChange={setOpen} />}
    </>
  );
}
