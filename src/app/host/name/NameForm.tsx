"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useState, useTransition } from "react";
import { Sign } from "@/components/aangan/sign/Sign";
import { Button } from "@/components/ui/button";
import { contentProblem } from "@/lib/host/content";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { notify } from "@/lib/toast";
import { saveName } from "../actions";

const MAX = 60;

/** The name box with her sign above it: every letter repaints the board, so a long name is seen before it is saved. */
export function NameForm({ initial, type, category, seed, kind, by }: { initial: string; type: BusinessType; category: string; seed: string; kind: string; by: string }) {
  const t = useTranslations("pageName");
  const tp = useTranslations("page");
  const tx = useTranslations("content");
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // The board may lag a letter behind on a slow phone; the box never does.
  const shown = useDeferredValue(name);
  const bad = contentProblem(type, name);
  const say = problem ?? (bad ? tx(bad.kind, { word: bad.word }) : null);

  const save = () =>
    start(async () => {
      setProblem(null);
      if (!name.trim()) return setProblem(t("empty"));
      const r = await saveName(name).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (r.ok) {
        void notify(tp("saved"));
        router.push("/host");
        router.refresh();
        return;
      }
      setProblem(r.problem === "empty" ? t("empty") : r.problem === "long" ? t("long", { max: MAX }) : r.problem === "content" ? tx(r.content.kind, { word: r.content.word }) : tp("failed"));
    });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Sign type={type} category={category} seed={seed} kind={kind} name={shown.trim() || " "} by={by} testId="name-sign" />
      <div>
        <label htmlFor={id} className="block text-body font-semibold text-ink">
          {t("label")}
        </label>
        <input
          id={id}
          name="name"
          value={name}
          maxLength={MAX}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={!!say}
          aria-describedby={say ? `${id}-problem` : undefined}
          onChange={(e) => {
            setName(e.target.value);
            setProblem(null);
          }}
          className="mt-1.5 min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger"
          data-testid="name-input"
        />
        {say && (
          <p id={`${id}-problem`} role="alert" className="mt-1.5 break-words text-small font-semibold text-danger" data-testid="name-problem">
            {say}
          </p>
        )}
      </div>
      <Button type="submit" disabled={pending || !!bad} aria-busy={pending} data-testid="name-save">
        {pending ? tp("saving") : tp("save")}
      </Button>
    </form>
  );
}
