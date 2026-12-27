"use client";

import { useState } from "react";
import type { Notice } from "@/lib/attendance/notices";
import type { Reason } from "@/lib/attendance/rules";
import type { SlowWords } from "@/lib/slow";
import { cn } from "@/lib/utils";

/**
 * Sick · Travel · Other on the class page: for a note the parent sent, or for a day the host marked absent (30 days).
 * One tap sets it, the same tap clears it. The key at the call site carries the stored reason, so a refresh wins.
 */
export function WhyPick({ on, value, words, label, testId }: { on: { enrollment: string; note: Notice } | { attendance: string }; value: Reason | null; words: { reasons: [Reason, string][]; saved: string; cleared: string; failed: string; slow: SlowWords }; label: string; testId: string }) {
  const [now, setNow] = useState(value);
  const [busy, setBusy] = useState(false);
  const pick = async (k: Reason) => {
    const next = now === k ? null : k;
    setNow(next);
    setBusy(true);
    try {
      const [{ tell, rowReason }, { notify }] = await Promise.all([import("./notes"), import("@/lib/toast")]);
      const ok = "note" in on ? (await tell(on.enrollment, { ...on.note, reason: next }, null, words.slow)).ok : await rowReason(on.attendance, next);
      if (!ok) setNow(now);
      void notify(ok ? (next ? words.saved : words.cleared) : words.failed, { duration: ok ? 2000 : 4000 });
    } catch {
      setNow(now);
    }
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {words.reasons.map(([k, text]) => (
        <button
          key={k}
          type="button"
          aria-pressed={now === k}
          disabled={busy}
          onClick={() => void pick(k)}
          className={cn("pressable inline-flex min-h-11 items-center justify-center rounded-pill border-[1.5px] px-3.5 text-body font-semibold", now === k ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
          data-testid={`${testId}-${k}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
