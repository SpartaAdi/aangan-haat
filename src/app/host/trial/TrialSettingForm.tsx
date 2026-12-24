"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveTrialSetting } from "@/lib/trials/actions";
import { trialNoteOk } from "@/lib/trials/rules";
import { cn } from "@/lib/utils";

const choice = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-chip border-[1.5px] px-4 text-body font-semibold",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );

export function TrialSettingForm({ page, on, note }: { page: string; on: boolean; note: string }) {
  const t = useTranslations("hostTrials");
  const tx = useTranslations("content");
  const router = useRouter();
  const [isOn, setOn] = useState(on);
  const [text, setText] = useState(note);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      setProblem(null);
      if (!trialNoteOk(text)) return setProblem(t("noteBad"));
      try {
        const r = await saveTrialSetting(page, isOn, text);
        if (!r.ok) return setProblem(r.content ? tx(r.content.kind, { word: r.content.word }) : r.problem === "note" ? t("noteBad") : t("failed"));
        router.push("/host");
      } catch {
        setProblem(t("failed"));
      }
    });
  return (
    <div className="space-y-5">
      <div className="flex gap-2" role="group" aria-label={t("switchTitle")}>
        <button type="button" className={choice(isOn)} aria-pressed={isOn} onClick={() => setOn(true)} data-testid="trial-on">{t("on")}</button>
        <button type="button" className={choice(!isOn)} aria-pressed={!isOn} onClick={() => setOn(false)} data-testid="trial-off">{t("off")}</button>
      </div>
      <label className="block">
        <span className="text-body-strong text-ink">{t("noteLabel")}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={140}
          rows={2}
          placeholder={t("notePlaceholder")}
          data-testid="trial-note"
          className="mt-1 block w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body text-ink"
        />
        <span className="mt-1 flex justify-between gap-2 text-small text-ink-3">
          <span>{t("noteHint")}</span>
          <span className="tabular-nums">{t("noteCount", { count: text.trim().length, max: 140 })}</span>
        </span>
      </label>
      {problem && <p role="alert" className="text-body text-danger" data-testid="trial-setting-problem">{problem}</p>}
      <button type="button" disabled={pending} aria-busy={pending} onClick={save} data-testid="trial-save"
        className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60">
        {t("save")}
      </button>
    </div>
  );
}
