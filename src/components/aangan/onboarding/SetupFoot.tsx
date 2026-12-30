"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The bar at the bottom edge: one button, and under it one quiet line or "Later".
 * R5a: when "Later" goes (`gone`: nothing is missing any more), its row stays, empty. Without it the button dropped by
 * 48 px, and a finger already down on "Next" lifted beside it: the tap was lost every time (scripts/probes/lost-tap.mjs
 * --screens next). A screen that never showed "Later" has no empty row.
 */
export function SetupFoot({ label, ready, busy = false, onNext, later, note, problem, testId = "setup-next" }: { label: string; ready: boolean; busy?: boolean; onNext: () => void; later?: { label: string; onClick: () => void; gone?: boolean }; note?: string; problem?: string | null; testId?: string }) {
  const [row, setRow] = useState(false);
  const keep = !!later && (!later.gone || row);
  if (keep !== row) setRow(keep);
  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3">
      <div className="mx-auto max-w-lg">
        {problem && (
          <p role="alert" className="mb-2 break-words text-small font-semibold text-danger" data-testid="setup-problem">
            {problem}
          </p>
        )}
        <Button onClick={onNext} aria-disabled={!ready || busy} aria-busy={busy} data-testid={testId}>
          {label}
        </Button>
        {later && keep && (
          <button type="button" onClick={later.onClick} className={`${later.gone ? "invisible " : ""}pressable mx-auto mt-1 flex min-h-11 items-center px-4 text-body font-semibold text-brand`} data-testid="setup-later">
            {later.label}
          </button>
        )}
        {note && <p className="mt-2 text-center text-small text-ink-3">{note}</p>}
      </div>
    </div>
  );
}
