"use client";

import { useState, type ReactNode } from "react";

export type WhyStrings = { ask: string; logged: string; cancel: string };
export type WhyReason = { key: string; label: string };

const chip = "pressable inline-flex min-h-11 items-center justify-center rounded-chip border-[1.5px] border-brand bg-surface px-3 text-body font-semibold text-brand disabled:opacity-60";

/** S-AUDIT 2a · one tap opens the question, one tap on a reason does it. The reason goes into the admin log. */
export function WhyStep({ trigger, reasons, strings, busy, onPick, testId }: { trigger: (open: () => void) => ReactNode; reasons: WhyReason[]; strings: WhyStrings; busy: boolean; onPick: (reason: string) => void; testId: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <>{trigger(() => setAsking(true))}</>;
  return (
    <div role="group" aria-label={strings.ask} className="w-full space-y-2 rounded-card border border-line p-3" data-testid={testId}>
      <p className="text-small font-semibold text-ink">{strings.ask}</p>
      <div className="flex flex-wrap gap-2">
        {reasons.map((r, i) => (
          <button key={r.key} type="button" autoFocus={i === 0} disabled={busy} className={chip} onClick={() => { setAsking(false); onPick(r.key); }}>
            {r.label}
          </button>
        ))}
        <button type="button" disabled={busy} className="pressable min-h-11 px-3 text-body font-semibold text-ink-2" onClick={() => setAsking(false)}>
          {strings.cancel}
        </button>
      </div>
      <p className="text-micro text-ink-3">{strings.logged}</p>
    </div>
  );
}
