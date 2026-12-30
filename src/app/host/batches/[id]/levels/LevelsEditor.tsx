"use client";

import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { canMoveUp, levelsPath, listProblem, MAX_LEVELS, MAX_MEANING, MAX_NAME, type Draft, type LevelProblem } from "@/lib/levels/rules";
import { saveLevels } from "./actions";

const input = "min-h-[52px] w-full min-w-0 rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const small = "pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold disabled:opacity-40";
export type Start = { key: string; label: string; levels: { name: string; meaning: string | null }[] };

/** S13b · A class's level list: start from a ready list (or another class's), change any word, Save. */
export function LevelsEditor({ batch, saved, starts }: { batch: string; saved: Draft[]; starts: Start[] }) {
  const t = useTranslations("levels");
  const router = useRouter();
  const next = useRef(0);
  const fresh = (name = "", meaning = ""): Draft => ({ key: `n${next.current++}`, name, meaning });
  const [list, setList] = useState<Draft[]>(saved);
  const [problem, setProblem] = useState<LevelProblem | null>(null);
  const [pending, start] = useTransition();
  const change = (l: Draft[]) => {
    setList(l);
    setProblem(null);
  };
  const edit = (i: number, part: Partial<Draft>) => change(list.map((l, j) => (j === i ? { ...l, ...part } : l)));
  const up = (i: number) => change(list.map((l, j) => (j === i - 1 ? list[i]! : j === i ? list[i - 1]! : l)));
  const save = () => {
    const wrong = listProblem(list);
    if (wrong) return setProblem(wrong);
    start(async () => {
      const r = await saveLevels(batch, list.map(({ id, name, meaning }) => ({ id, name, meaning }))).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok) return setProblem(r.problem);
      router.replace(levelsPath(batch));
      router.refresh();
    });
  };

  if (list.length === 0) {
    return (
      <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="levels-start">
        <h2 className="font-display text-h2 text-ink">{t("startTitle")}</h2>
        <p className="text-body text-ink-2">{t("startBody")}</p>
        <div className="grid gap-2">
          {starts.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => change(s.levels.map((l) => fresh(l.name, l.meaning ?? "")))}
              className="pressable min-h-[52px] rounded-card border-[1.5px] border-line bg-surface px-4 py-2 text-left text-body font-semibold break-words text-ink"
              data-testid={`levels-start-${s.key}`}
            >
              {s.label}
            </button>
          ))}
          <button type="button" onClick={() => change([fresh()])} className="pressable min-h-11 px-4 text-left text-body font-semibold text-brand underline underline-offset-4" data-testid="levels-start-own">
            {t("own")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4" data-testid="levels-editor">
      <p className="text-body font-semibold text-ink">{t("neverChild")}</p>
      {saved.some((l) => l.reached) && <p className="text-body text-ink-2">{t("parentsSee")}</p>}
      <ol className="space-y-3">
        {list.map((l, i) => (
          <li key={l.key} className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="level-edit">
            <label className="block">
              <span className="mb-1 block text-small font-semibold text-ink-2">{t("nth", { n: i + 1 })}</span>
              <input value={l.name} onChange={(e) => edit(i, { name: e.target.value })} maxLength={MAX_NAME} autoComplete="off" className={input} data-testid="level-name" />
            </label>
            <label className="block">
              <span className="mb-1 block text-small font-semibold text-ink-2">{t("meaning")}</span>
              <textarea value={l.meaning} onChange={(e) => edit(i, { meaning: e.target.value.replace(/\n/g, " ") })} rows={2} maxLength={MAX_MEANING} autoComplete="off" className={`${input} resize-none py-2.5`} data-testid="level-meaning" />
            </label>
            {l.reached && <p className="text-small text-ink-2">{t("locked")}</p>}
            <div className="flex flex-wrap gap-x-5">
              {canMoveUp(list, i) && (
                <button type="button" onClick={() => up(i)} className={`${small} text-brand`} data-testid="level-up">
                  <ArrowUp className="size-5" aria-hidden />
                  {t("up")}
                </button>
              )}
              {!l.reached && (
                <button type="button" onClick={() => change(list.filter((_, j) => j !== i))} className={`${small} text-danger`} data-testid="level-remove">
                  <Trash2 className="size-5" aria-hidden />
                  {t("remove")}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {list.length < MAX_LEVELS && (
        <button type="button" onClick={() => change([...list, fresh()])} className={`${small} text-brand`} data-testid="level-add">
          <Plus className="size-5" aria-hidden />
          {t("addLevel")}
        </button>
      )}
      {problem && (
        <p role="alert" className="break-words text-body font-semibold text-danger" data-testid="levels-problem">
          {t(`problem.${problem}`)}
        </p>
      )}
      {/* Plain buttons here and in LevelMarks (as in CopyShare): the Button component would add 2.5 KB to this screen. */}
      <button
        type="button"
        onClick={save}
        disabled={pending}
        aria-busy={pending}
        className="pressable min-h-[52px] w-full rounded-card bg-brand px-5 py-3 text-body font-semibold text-white disabled:opacity-45"
        data-testid="levels-save"
      >
        {pending ? t("saving") : t("save")}
      </button>
    </section>
  );
}
