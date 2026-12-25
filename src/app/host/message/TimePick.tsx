"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Pick } from "@/components/aangan/PickChips";
import { timeRange } from "@/lib/host/time-range";
import type { Times } from "@/lib/message/ready";
import { plusHour } from "@/lib/roster/batch-name";

const box = "min-h-13 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";
/** Every half hour from 6 AM to 10 PM, and the times this class has if they lie between. */
const HALVES = Array.from({ length: 33 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export const same = (a?: Times | null, b?: Times | null) => !!a && !!b && a.join() === b.join();
export const chipTime = (x: Times) => x.join("-");

/**
 * A time as chips, and "Other time": From and To. The form gets `time` = "18:00-19:00", or an empty `time` with `start`
 * and `end`. Give it a new key when the day's own time is another one: its choice starts again.
 */
export function TimePick({ label, options, value, from, onTime }: { label: string; options: { t: Times; label: string }[]; value: Times | null; /** Where From and To start. */ from: Times; onTime: (t: Times) => void }) {
  const t = useTranslations("classTime");
  const tr = useTranslations("roster");
  const [other, setOther] = useState(false);
  const [own, setOwn] = useState(from);
  const all = [...new Set([...HALVES, ...from])].sort();
  const set = (x: Times) => {
    setOwn(x);
    onTime(x);
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-body font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2" data-testid="time-chips">
        <Pick
          name="time"
          value={other ? "" : value ? chipTime(value) : "none"}
          options={[...options.map((o) => ({ v: chipTime(o.t), label: o.label })), { v: "", label: t("otherTime") }]}
          onPick={(v) => {
            setOther(!v);
            if (v) onTime(v.split("-") as Times);
            else onTime(own);
          }}
          testId="time-chip"
        />
      </div>
      {other && (
        <div className="time-pair step-enter mt-3">
          <label>
            <span className="mb-1 block text-small font-semibold text-ink-2">{tr("fromLabel")}</span>
            <select name="start" value={own[0]} onChange={(e) => set([e.target.value, own[1] <= e.target.value ? plusHour(e.target.value) : own[1]])} className={box} data-testid="time-from">
              {all.map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-small font-semibold text-ink-2">{tr("toLabel")}</span>
            <select name="end" value={own[1]} onChange={(e) => set([own[0], e.target.value])} className={box} data-testid="time-to">
              {all.filter((o) => o > own[0]).map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </label>
        </div>
      )}
    </fieldset>
  );
}
