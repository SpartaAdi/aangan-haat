"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { HIDE_REASONS, type HideReason } from "@/lib/trust/rules";
import { adminStarsSet, adminToolSet, adminTrustSet } from "../page-actions";

/** S13e · On / Off for ratings or recommendations (S13b: and levels, and the families list; S13d1 events; S13d2 competitions). The state is in words above; the button says what a tap does. */
export function TrustSwitch({ name, on, labels }: { name: "ratings" | "recommendations" | "levels" | "families" | "events" | "competitions"; on: boolean; labels: { next: string; working: string; failed: string } }) {
  const router = useRouter();
  const [problem, setProblem] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div>
      <Button
        size="md"
        variant="secondary"
        disabled={pending}
        data-testid={`turn-${name}`}
        onClick={() =>
          start(async () => {
            const r = await (name === "ratings" || name === "recommendations" ? adminTrustSet(name, !on) : adminToolSet(name, !on));
            setProblem(!r.ok);
            if (r.ok) router.refresh();
          })
        }
      >
        {pending ? labels.working : labels.next}
      </Button>
      {problem && <p role="alert" className="mt-1 text-small text-danger">{labels.failed}</p>}
    </div>
  );
}

export type StarsStrings = { hide: string; show: string; hideConfirm: string; reasonLabel: string; reasons: Record<HideReason, string>; cancel: string; working: string; failed: string };

export function StarsControl({ id, hidden, strings: s }: { id: string; hidden: boolean; strings: StarsStrings }) {
  const router = useRouter();
  const ids = useId();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<HideReason>("organised");
  const [problem, setProblem] = useState(false);
  const [pending, start] = useTransition();
  const run = (hide: boolean) =>
    start(async () => {
      const r = await adminStarsSet({ id, hide, reason: hide ? reason : undefined });
      setProblem(!r.ok);
      if (!r.ok) return;
      setAsking(false);
      router.refresh();
    });
  return (
    <div className="mt-2 space-y-2">
      {asking && !hidden ? (
        <>
          <label htmlFor={`${ids}-r`} className="block text-small font-semibold text-ink">{s.reasonLabel}</label>
          <select id={`${ids}-r`} value={reason} onChange={(e) => setReason(e.target.value as HideReason)} className="min-h-11 w-full rounded-chip border border-line bg-surface px-3 text-body">
            {HIDE_REASONS.map((r) => (
              <option key={r} value={r}>{s.reasons[r]}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <Button size="md" variant="danger" disabled={pending} onClick={() => run(true)} data-testid="stars-hide-confirm">{pending ? s.working : s.hideConfirm}</Button>
            <Button size="md" variant="ghost" disabled={pending} onClick={() => setAsking(false)}>{s.cancel}</Button>
          </div>
        </>
      ) : (
        <Button size="md" variant="ghost" disabled={pending} onClick={() => (hidden ? run(false) : setAsking(true))} data-testid={hidden ? "stars-show" : "stars-hide"}>
          {pending ? s.working : hidden ? s.show : s.hide}
        </Button>
      )}
      {problem && <p role="alert" className="text-small text-danger">{s.failed}</p>}
    </div>
  );
}
