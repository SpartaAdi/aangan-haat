"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PHOTO_REASONS, type PhotoReason } from "@/lib/host/rules";
import { adminPhotoDecide, adminSetPhotoReview } from "../page-actions";

export type PhotoStrings = {
  approve: string; ok: string; reject: string; remove: string; reasonLabel: string; reasons: Record<PhotoReason, string>;
  noteLabel: string; confirmReject: string; cancel: string; working: string; approved: string; rejected: string; looked: string;
  needNote: string; failed: string;
};

/** Approve (pre) / Looks fine (post) / Reject-remove with a reason. Rejecting deletes the files. */
export function PhotoDecision({ id, kind, strings: s }: { id: string; kind: "pending" | "live"; strings: PhotoStrings }) {
  const ids = useId();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<PhotoReason>("children");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const decide = (decision: "approve" | "ok" | "reject") =>
    start(async () => {
      setProblem(null);
      const r = await adminPhotoDecide({ id, decision, reason: decision === "reject" ? reason : undefined, note });
      if (!r.ok) return setProblem(r.problem === "need_note" ? s.needNote : s.failed);
      setDone(decision === "approve" ? s.approved : decision === "ok" ? s.looked : s.rejected);
    });

  if (done) return <p className="text-body font-semibold text-success" aria-live="polite">{done}</p>;

  return (
    <div className="space-y-2">
      {!rejecting ? (
        <div className="flex flex-wrap gap-2">
          <Button size="md" disabled={pending} onClick={() => decide(kind === "pending" ? "approve" : "ok")}>
            {pending ? s.working : kind === "pending" ? s.approve : s.ok}
          </Button>
          <Button size="md" variant="secondary" disabled={pending} onClick={() => setRejecting(true)}>
            {kind === "pending" ? s.reject : s.remove}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor={`${ids}-r`} className="block text-small font-semibold text-ink">{s.reasonLabel}</label>
          <select id={`${ids}-r`} value={reason} onChange={(e) => setReason(e.target.value as PhotoReason)} className="min-h-11 w-full rounded-chip border border-line bg-surface px-3 text-body">
            {PHOTO_REASONS.map((r) => (
              <option key={r} value={r}>{s.reasons[r]}</option>
            ))}
          </select>
          {reason === "other" && (
            <>
              <label htmlFor={`${ids}-n`} className="block text-small font-semibold text-ink">{s.noteLabel}</label>
              <textarea id={`${ids}-n`} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} rows={2} className="w-full rounded-chip border border-line bg-surface p-2 text-body" />
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="md" variant="danger" disabled={pending} onClick={() => decide("reject")}>{pending ? s.working : s.confirmReject}</Button>
            <Button size="md" variant="ghost" disabled={pending} onClick={() => setRejecting(false)}>{s.cancel}</Button>
          </div>
        </div>
      )}
      {problem && <p role="alert" className="text-small text-danger">{problem}</p>}
    </div>
  );
}

export function ModeSwitch({ current, labels }: { current: "pre" | "post"; labels: { toPre: string; toPost: string; working: string; failed: string } }) {
  const router = useRouter();
  const [problem, setProblem] = useState(false);
  const [pending, start] = useTransition();
  const next = current === "pre" ? "post" : "pre";
  return (
    <div>
      <Button
        size="md"
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await adminSetPhotoReview(next);
            setProblem(!r.ok);
            if (r.ok) router.refresh();
          })
        }
      >
        {pending ? labels.working : next === "pre" ? labels.toPre : labels.toPost}
      </Button>
      {problem && <p role="alert" className="mt-1 text-small text-danger">{labels.failed}</p>}
    </div>
  );
}
