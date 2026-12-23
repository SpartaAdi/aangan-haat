"use client";

import { useRef, useState } from "react";
import { SubmitButton } from "@/components/aangan/SubmitButton";

type Row = { id: string; child: string; who: string; result: string; label: string };
type Labels = { everyone: string; note: string; save: string; saving: string };

/** S13d2 · one picker per child, one Save. "Everyone took part" fills only the empty ones; nothing is kept until Save. */
export function ResultsForm({ event, rows, choices, labels, action }: { event: string; rows: Row[]; choices: { value: string; text: string }[]; labels: Labels; action: (form: FormData) => Promise<void> }) {
  const form = useRef<HTMLFormElement>(null);
  const [empty, setEmpty] = useState(rows.some((r) => !r.result));
  const picks = () => [...(form.current?.querySelectorAll("select") ?? [])];
  const look = () => setEmpty(picks().some((s) => !s.value));
  return (
    <form ref={form} action={action} onChange={look} className="space-y-3" data-testid="results-form">
      <input type="hidden" name="event" value={event} />
      <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3" data-testid="result-row">
            <label htmlFor={`r-${r.id}`} className="min-w-[8rem] flex-1">
              <span className="block break-words text-body font-semibold text-ink">{r.child}</span>
              <span className="block break-words text-small text-ink-2">{r.who}</span>
            </label>
            <select
              id={`r-${r.id}`}
              name={`r-${r.id}`}
              defaultValue={r.result}
              aria-label={r.label}
              className="min-h-[52px] min-w-[9.5rem] flex-1 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand"
              data-testid="result-pick"
            >
              {choices.map((c) => <option key={c.value} value={c.value}>{c.text}</option>)}
            </select>
          </li>
        ))}
      </ul>
      <div>
        <button
          type="button"
          disabled={!empty}
          onClick={() => {
            for (const s of picks()) if (!s.value) s.value = "part";
            look();
          }}
          className="pressable inline-flex min-h-12 w-full items-center justify-center rounded-card border-[1.5px] border-brand bg-surface px-4 py-2 text-center text-body font-semibold text-brand disabled:opacity-60"
          data-testid="results-everyone"
        >
          {labels.everyone}
        </button>
        <p className="mt-1 text-small text-ink-2">{labels.note}</p>
      </div>
      <SubmitButton
        label={labels.save}
        busy={labels.saving}
        className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white shadow-card disabled:opacity-60"
        testId="results-save"
      />
    </form>
  );
}
