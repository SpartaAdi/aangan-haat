"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminGrievanceUpdate } from "../concierge-actions";

const btn = "pressable inline-flex min-h-11 items-center justify-center rounded-card px-4 text-body font-semibold disabled:opacity-60";

export type ReplyStrings = Record<"reply" | "acknowledge" | "saveReply" | "resolve" | "failed", string>;

/** open → acknowledged → resolved, with a reply note the person sees. Audit-logged in the database. */
export function GrievanceActions({ id, status, reply, strings }: { id: string; status: "open" | "acknowledged"; reply: string; strings: ReplyStrings }) {
  const router = useRouter();
  const [note, setNote] = useState(reply);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const go = async (next: "acknowledged" | "resolved") => {
    setBusy(true);
    setProblem(null);
    const r = await adminGrievanceUpdate(id, next, note).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r?.message ?? strings.failed);
    router.refresh();
  };
  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="block text-small font-semibold text-ink">{strings.reply}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className="block min-h-16 w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body" />
      </label>
      <div className="flex flex-wrap gap-2">
        {status === "open" ? (
          <button type="button" disabled={busy} onClick={() => go("acknowledged")} className={`${btn} bg-brand text-white`} data-testid="acknowledge">{strings.acknowledge}</button>
        ) : (
          <button type="button" disabled={busy || !note.trim() || note.trim() === reply.trim()} onClick={() => go("acknowledged")} className={`${btn} border-[1.5px] border-brand bg-surface text-brand`}>{strings.saveReply}</button>
        )}
        <button type="button" disabled={busy} onClick={() => go("resolved")} className={`${btn} border-[1.5px] border-success bg-surface text-success`}>{strings.resolve}</button>
      </div>
      {problem && <p role="alert" className="text-small text-danger">{problem}</p>}
    </div>
  );
}
