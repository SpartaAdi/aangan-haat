"use client";

import { useState } from "react";
import { adminShowPhone } from "./actions";
import { WhyStep, type WhyReason, type WhyStrings } from "./WhyStep";

/** S-AUDIT 2a · "…1234" with Show number → why → the full number. The server writes the admin log before it answers. */
export function PhoneReveal({ kind, id, masked, reasons, strings }: { kind: "flat_check" | "fssai"; id: string; masked: string; reasons: WhyReason[]; strings: WhyStrings & { show: string; failed: string } }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pick = async (reason: string) => {
    setBusy(true);
    setFailed(false);
    const r = await adminShowPhone(kind, id, reason).catch(() => ({ ok: false as const }));
    setBusy(false);
    if (r.ok) setPhone(r.phone);
    else setFailed(true);
  };
  return (
    <div className="text-small text-ink-3" data-testid="phone-reveal">
      <span aria-live="polite" className="tabular-nums">{phone ?? masked}</span>
      {!phone && (
        <WhyStep
          reasons={reasons}
          strings={strings}
          busy={busy}
          onPick={(r) => void pick(r)}
          testId="phone-why"
          trigger={(open) => (
            <button type="button" disabled={busy} onClick={open} className="pressable ml-2 min-h-11 font-semibold text-brand underline underline-offset-4 disabled:opacity-60" data-testid="phone-show">
              {strings.show}
            </button>
          )}
        />
      )}
      {failed && <span role="alert" className="block text-danger">{strings.failed}</span>}
    </div>
  );
}
