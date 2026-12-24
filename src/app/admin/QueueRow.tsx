"use client";

import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { NOTE_MAX, REASONS, type Reason } from "@/lib/verification/rules";
import { adminDecide, adminOpenFile, type DecideResult } from "./actions";
import { WhyStep, type WhyReason, type WhyStrings } from "./WhyStep";

type Problem = Extract<DecideResult, { ok: false }>["problem"];
export type QueueStrings = {
  open: string; opening: string; openAgain: string; openFailed: string; popupBlocked: string;
  approve: string; reject: string; reasonLabel: string; reasons: Record<Reason, string>;
  noteLabel: string; notePlaceholder: string; confirmReject: string; cancel: string; close: string; working: string;
  fileDeleted: string; approved: string; rejected: string; whatsapp: string; noPhone: string;
  problems: Record<Problem, string>;
  why: WhyStrings & { reasons: WhyReason[] };
};

/** One waiting request: open the file (why → ≤ 2 min link), then approve or reject with a reason. */
export function QueueRow({ id, hasPhone, strings: s }: { id: string; hasPhone: boolean; strings: QueueStrings }) {
  const router = useRouter();
  const ids = useId();
  const [opening, setOpening] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);
  const [openProblem, setOpenProblem] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<Reason>("unclear");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState<{ decision: "approved" | "rejected"; whatsapp: string | null } | null>(null);

  const open = async (why: string) => {
    setOpening(true);
    setOpenProblem(false);
    setFallback(null);
    // Open the tab inside the click, then point it at the link (browsers block tabs opened later).
    const tab = window.open("about:blank", "_blank");
    const res = await adminOpenFile(id, why).catch(() => ({ ok: false as const }));
    setOpening(false);
    if (!res.ok) {
      tab?.close();
      setOpenProblem(true);
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = res.url;
    } else setFallback(res.url);
  };

  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true);
    setProblem(null);
    const res = await adminDecide({ id, decision, reason: decision === "rejected" ? reason : undefined, note }).catch(() => ({ ok: false as const, problem: "failed" as const }));
    setBusy(false);
    if (!res.ok) return setProblem(res.problem);
    setDone({ decision, whatsapp: res.whatsapp });
  };

  if (done) {
    return (
      <div className="space-y-2" aria-live="polite">
        <p className="text-body font-semibold text-ink">
          {done.decision === "approved" ? s.approved : s.rejected} · <span className="text-success">{s.fileDeleted}</span>
        </p>
        {done.whatsapp ? (
          <Button asChild variant="whatsapp" size="md">
            <a href={done.whatsapp} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden />
              {s.whatsapp}
            </a>
          </Button>
        ) : (
          <p className="text-small text-ink-3">{s.noPhone}</p>
        )}
        <button type="button" className="block text-small text-brand underline underline-offset-4" onClick={() => router.refresh()}>
          {s.close}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <WhyStep
          reasons={s.why.reasons}
          strings={s.why}
          busy={opening || busy}
          onPick={(r) => void open(r)}
          testId="file-why"
          trigger={(ask) => (
            <Button size="md" variant="secondary" onClick={ask} disabled={opening || busy}>
              {opening ? s.opening : s.open}
            </Button>
          )}
        />
        {!rejecting && (
          <>
            <Button size="md" onClick={() => decide("approved")} disabled={busy}>
              {s.approve}
            </Button>
            <Button size="md" variant="danger" onClick={() => setRejecting(true)} disabled={busy}>
              {s.reject}
            </Button>
          </>
        )}
      </div>
      {openProblem && <p className="text-small text-danger">{s.openFailed}</p>}
      {fallback && (
        <p className="text-small text-ink-2">
          {s.popupBlocked}{" "}
          <a href={fallback} target="_blank" rel="noopener noreferrer" className="text-brand underline">
            {s.openAgain}
          </a>
        </p>
      )}
      {rejecting && (
        <div className="space-y-3 rounded-card border border-line p-3">
          <label htmlFor={`${ids}-reason`} className="block text-small font-semibold text-ink">
            {s.reasonLabel}
          </label>
          <select
            id={`${ids}-reason`}
            value={reason}
            onChange={(e) => setReason(e.target.value as Reason)}
            className="min-h-11 w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body"
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {s.reasons[r]}
              </option>
            ))}
          </select>
          {reason === "other" && (
            <>
              <label htmlFor={`${ids}-note`} className="block text-small font-semibold text-ink">
                {s.noteLabel}
              </label>
              <textarea
                id={`${ids}-note`}
                value={note}
                maxLength={NOTE_MAX}
                rows={2}
                placeholder={s.notePlaceholder}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body"
              />
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="md" variant="danger" onClick={() => decide("rejected")} disabled={busy}>
              {busy ? s.working : s.confirmReject}
            </Button>
            <Button size="md" variant="ghost" onClick={() => setRejecting(false)} disabled={busy}>
              {s.cancel}
            </Button>
          </div>
        </div>
      )}
      {busy && !rejecting && <p className="text-small text-ink-3">{s.working}</p>}
      {problem && (
        <p role="alert" className="text-small text-danger">
          {s.problems[problem]}
        </p>
      )}
      {!hasPhone && <p className="text-small text-ink-3">{s.noPhone}</p>}
    </div>
  );
}
