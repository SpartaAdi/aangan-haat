"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { onTap } from "@/lib/on-tap";
import type { AgeBand } from "@/lib/roster/batch-name";
import type { RosterRow } from "@/lib/roster/load";

export type RosterBatch = { id: string; name: string; capacity: number; live: number; fee: number; age_band: AgeBand; days: number[] };
/** `facts` = what the row says (StudentFacts), ready from the server: only the tap and the find box need code here. */
export type StudentItem = { row: RosterRow; batch: RosterBatch; facts: ReactNode };

/** The student's card: loaded when a finger comes down on a name. */
export const StudentCard = onTap(() => import("./StudentCard").then((m) => m.StudentCard));

/** R2a · one student, on Students and on the batch's own screen. A tap opens the student's card. */
export function StudentRow({ facts, byParent = false, open = false, onOpen }: { facts: ReactNode; /** Found by the parent's name: say whose parent that is. */ byParent?: boolean; /** R4b: marked on a wide screen, where the card stands beside the list. */ open?: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onPointerDown={StudentCard.warm} onClick={onOpen} data-by-parent={byParent || undefined} aria-current={open || undefined} className="group/row pressable flex min-h-15 w-full items-center gap-3 py-2.5 text-left" data-testid="student-row">
        {facts}
      </button>
    </li>
  );
}

/** Back from WhatsApp (an invite sent) or from the phone's Back: show the fresh list. */
export function useFreshList() {
  const router = useRouter();
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    const shown = (e: PageTransitionEvent) => e.persisted && router.refresh();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", shown);
    };
  }, [router]);
}
