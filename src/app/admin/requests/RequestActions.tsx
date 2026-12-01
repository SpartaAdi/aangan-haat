"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { at } from "../client-t";
import { adminRequestClose } from "../concierge-actions";

const btn = "pressable inline-flex min-h-11 items-center justify-center rounded-card px-4 text-body font-semibold disabled:opacity-60";

/** Mark done (help) · Approve / Refuse (claim confirmation). Audit-logged in the database. */
export function RequestActions({ id, claim }: { id: string; claim: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const close = async (outcome: "done" | "approved" | "refused") => {
    setBusy(true);
    setProblem(null);
    const r = await adminRequestClose(id, outcome).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r?.message ?? at("common.failed"));
    router.refresh();
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {claim ? (
          <>
            <button type="button" disabled={busy} onClick={() => close("approved")} className={`${btn} bg-brand text-white`}>{at("requests.approve")}</button>
            <button type="button" disabled={busy} onClick={() => close("refused")} className={`${btn} border-[1.5px] border-danger bg-surface text-danger`}>{at("requests.refuse")}</button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => close("done")} className={`${btn} bg-brand text-white`} data-testid="mark-done">{at("requests.done")}</button>
        )}
      </div>
      {problem && <p role="alert" className="text-small text-danger">{problem}</p>}
    </div>
  );
}
