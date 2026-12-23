"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminGrievanceNoteAdd, adminGrievanceNoteDelete } from "./actions";

export type NoteStrings = Record<"add" | "adding" | "hint" | "delete" | "sure" | "yes" | "keep" | "failed", string>;

/** The box for a private note. What was typed stays until it is saved; the list then shows the cleaned words. */
export function NoteAdd({ id, label, strings }: { id: string; label: string; strings: NoteStrings }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const add = async () => {
    setBusy(true);
    setProblem(null);
    const r = await adminGrievanceNoteAdd(id, text).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r?.message ?? strings.failed);
    setText("");
    router.refresh();
  };
  return (
    <div className="space-y-2">
      <textarea
        aria-label={label}
        aria-describedby={`hint-${id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        className="block min-h-16 w-full rounded-chip border-[1.5px] border-dashed border-ink-3/60 bg-surface px-3 py-2 text-body"
        data-testid="note-text"
      />
      <p id={`hint-${id}`} className="text-small text-ink-2">{strings.hint}</p>
      <button type="button" disabled={busy || !text.trim()} onClick={add} className="pressable inline-flex min-h-11 items-center rounded-card bg-ink px-4 text-body font-semibold text-surface disabled:opacity-60" data-testid="note-add">
        {busy ? strings.adding : strings.add}
      </button>
      {problem && <p role="alert" className="text-small font-semibold text-danger" data-testid="note-problem">{problem}</p>}
    </div>
  );
}

/** Delete asks once. There is no edit: delete and write again. */
export function NoteDelete({ id, strings }: { id: string; strings: NoteStrings }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const link = "pressable inline-flex min-h-11 items-center px-2 text-small font-semibold underline underline-offset-4 disabled:opacity-60";
  const remove = async () => {
    setBusy(true);
    const r = await adminGrievanceNoteDelete(id).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r?.message ?? strings.failed);
    router.refresh();
  };
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={`${link} text-ink-2`} data-testid="note-delete">{strings.delete}</button>;
  return (
    <span className="inline-flex flex-wrap items-center">
      <span className="text-small text-ink">{strings.sure}</span>
      <button type="button" disabled={busy} onClick={remove} className={`${link} text-danger`} data-testid="note-delete-yes">{strings.yes}</button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className={`${link} text-ink-2`}>{strings.keep}</button>
      {problem && <span role="alert" className="text-small font-semibold text-danger">{problem}</span>}
    </span>
  );
}
