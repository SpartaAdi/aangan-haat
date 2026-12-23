"use client";

import { useState, type ReactNode } from "react";
import { adminGuideSave } from "./actions";

/** One Save for all 16 boxes. If it can't be saved, everything typed stays. */
export function GuideForm({ save, saving, failed, children }: { save: string; saving: string; failed: string; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setAnswer(null);
        setAnswer(await adminGuideSave(form).catch(() => ({ ok: false, message: failed })));
        setBusy(false);
      }}
      onChange={() => setAnswer(null)}
      className="space-y-6"
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-6 text-body font-semibold text-white disabled:opacity-60" data-testid="guide-save">
          {busy ? saving : save}
        </button>
        <p role={answer && !answer.ok ? "alert" : "status"} className={`text-body font-semibold ${answer?.ok ? "text-success-ink" : "text-danger"}`} data-testid="guide-answer">
          {answer?.message}
        </p>
      </div>
    </form>
  );
}
