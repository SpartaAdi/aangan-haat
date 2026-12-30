"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Notice } from "@/lib/attendance/notices";
import { onTap } from "@/lib/on-tap";
import { loadNotes as notes } from "./load-notes";
import type { TakeBackWords } from "./notes";
import type { Ask } from "./types";

const Sheet = onTap(() => import("./CantComeSheet").then((m) => m.CantComeSheet));

/**
 * R3b · what a parent can do about today's class: "Can't come?", and what they already told the host with the way back.
 * One part for both, so the sheet stays open while the card behind it learns the news. The sheet and everything that
 * talks to the server load on the tap; words and looks come ready from the server (KidAction in ChildDay.tsx).
 */
export function DayAction({ ask, button, told, back, after, className }: {
  ask: Ask;
  /** null = nothing to ask any more today (away already). */
  button: { text: string; aria: string; look: string } | null;
  /** "✓ Absent today · Sent to Meera". */
  told: ReactNode;
  /** The note that can be taken back, with its button's words. */
  back: { note: Notice; text: string; look: string; words: TakeBackWords } | null;
  /** Below, once something was sent on this screen and the sheet is closed (phone alerts, on the class page). */
  after?: ReactNode;
  className: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState([false, 0] as [on: boolean, times: number]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(0); // 1 = on its way, 2 = there was no network
  return (
    <div className={className}>
      {(told || back) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4" data-testid="day-sent" data-kind={back?.note.kind} aria-live="polite">
          {told}
          {back && (
            <button
              type="button"
              disabled={busy === 1}
              onPointerDown={() => void notes().catch(() => 0)}
              onClick={async () => {
                setBusy(1);
                try {
                  await (await notes()).takeBack(ask.enrollment, back.note, ask.today, back.words, () => router.refresh());
                } catch {
                  if (!navigator.onLine) return setBusy(2);
                  location.reload(); // The file didn't come: a fresh page shows what is true and brings it.
                }
                setBusy(0);
              }}
              className={back.look}
              data-testid="day-back"
            >
              {busy > 1 ? back.words.failed : back.text}
            </button>
          )}
        </div>
      )}
      {button && (
        <button type="button" aria-label={button.aria} aria-haspopup="dialog" onPointerDown={Sheet.warm} onClick={() => setOpen([true, open[1] + 1])} className={button.look} data-testid="cant-come">
          {button.text}
        </button>
      )}
      {open[1] > 0 && <Sheet key={open[1]} {...ask} open={open[0]} onOpenChange={(on: boolean) => setOpen((o) => [on, o[1]])} onTold={() => setSent(true)} />}
      {sent && !open[0] && after}
    </div>
  );
}
