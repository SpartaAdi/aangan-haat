"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PAGE_REASONS, type PageReason } from "@/lib/host/rules";
import { adminPageStatus } from "../page-actions";

export type PageStrings = {
  pause: string; resume: string; lift: string; unpublish: string; reasonLabel: string; reasons: Record<PageReason, string>; noteLabel: string;
  confirmPause: string; confirmUnpublish: string; cancel: string; working: string; failed: string; resumeFailed: string;
};

/** `stopped` (S-AUDIT 2a): the pause outlived a close or an unpublish. Lifting it gives the host a draft to publish again. */
export function PageControls({ id, status, stopped, strings: s }: { id: string; status: "draft" | "live" | "paused"; stopped: boolean; strings: PageStrings }) {
  const router = useRouter();
  const ids = useId();
  const [asking, setAsking] = useState<"pause" | "unpublish" | null>(null);
  const [reason, setReason] = useState<PageReason>("wrong_details");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (action: "pause" | "resume" | "unpublish") =>
    start(async () => {
      setProblem(null);
      const r = await adminPageStatus({ id, action, reason, note });
      if (!r.ok) return setProblem(r.problem === "resume_blocked" ? s.resumeFailed : s.failed);
      setAsking(null);
      setNote("");
      router.refresh();
    });

  if (status === "draft" && !stopped) return null;

  if (asking) {
    return (
      <div className="space-y-2">
        <label htmlFor={`${ids}-r`} className="block text-small font-semibold text-ink">{s.reasonLabel}</label>
        <select id={`${ids}-r`} value={reason} onChange={(e) => setReason(e.target.value as PageReason)} className="min-h-11 w-full rounded-chip border border-line bg-surface px-3 text-body">
          {PAGE_REASONS.map((r) => (
            <option key={r} value={r}>{s.reasons[r]}</option>
          ))}
        </select>
        <label htmlFor={`${ids}-n`} className="block text-small font-semibold text-ink">{s.noteLabel}</label>
        <textarea id={`${ids}-n`} value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} className="w-full rounded-chip border border-line bg-surface p-2 text-body" />
        <div className="flex flex-wrap gap-2">
          <Button size="md" variant="danger" disabled={pending} onClick={() => run(asking)}>
            {pending ? s.working : asking === "pause" ? s.confirmPause : s.confirmUnpublish}
          </Button>
          <Button size="md" variant="ghost" disabled={pending} onClick={() => setAsking(null)}>{s.cancel}</Button>
        </div>
        {problem && <p role="alert" className="text-small text-danger">{problem}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === "live" && <Button size="md" variant="secondary" onClick={() => setAsking("pause")}>{s.pause}</Button>}
        {(status === "paused" || stopped) && <Button size="md" disabled={pending} onClick={() => run("resume")}>{pending ? s.working : stopped ? s.lift : s.resume}</Button>}
        {status !== "draft" && <Button size="md" variant="ghost" onClick={() => setAsking("unpublish")}>{s.unpublish}</Button>}
      </div>
      {problem && <p role="alert" className="text-small text-danger">{problem}</p>}
    </div>
  );
}
