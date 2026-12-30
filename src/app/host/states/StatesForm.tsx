"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { HostAnswers, HostStateKey } from "@/lib/host/rules";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveHostAnswers } from "../actions";

/**
 * Host states (Aditya, 2 Dec): every item answered Yes or No; neighbours see both answers.
 * Previous answers are filled in, so coming back to change one is a single tap + Save.
 */
export function StatesForm({ keys, initial, cameraLabel }: { keys: HostStateKey[]; initial: HostAnswers | null; cameraLabel: "camera" | "cameraWork" }) {
  const t = useTranslations("states");
  const tp = useTranslations("page");
  const router = useRouter();
  const [answers, setAnswers] = useState<HostAnswers>(initial ?? {});
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (k: HostStateKey, v: boolean) => {
    setProblem(null);
    setAnswers((a) => ({ ...a, [k]: v }));
  };

  const save = () => {
    if (keys.some((k) => typeof answers[k] !== "boolean")) return setProblem(t("pick"));
    start(async () => {
      const r = await saveHostAnswers(answers).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok) return setProblem(r.problem === "incomplete" ? t("pick") : tp("failed"));
      void notify(tp("saved"));
      router.push("/host");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {keys.map((k) => {
          const label = t(`items.${k === "camera" ? cameraLabel : k}`);
          const missing = problem !== null && typeof answers[k] !== "boolean";
          return (
            <li key={k} className={cn("rounded-card border-[1.5px] bg-surface p-3", missing ? "border-danger" : "border-line")}>
              <fieldset>
                <legend className="mb-2 break-words text-body font-semibold text-ink">{label}</legend>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
                  {([true, false] as const).map((v) => {
                    const on = answers[k] === v;
                    return (
                      <button
                        key={String(v)}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set(k, v)}
                        className={cn(
                          "pressable min-h-12 rounded-pill border-[1.5px] px-3 text-body font-semibold",
                          on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
                        )}
                      >
                        {v ? t("yes") : t("no")}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ul>
      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {problem}
        </p>
      )}
      <Button type="button" onClick={save} disabled={pending} aria-busy={pending}>
        {pending ? tp("saving") : tp("save")}
      </Button>
    </div>
  );
}
