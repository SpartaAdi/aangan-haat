"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/toast";
import { saveBio } from "./actions";
import { BioBox } from "./BioBox";

/** My page › About you: the box and Save. */
export function TextForm({ initial, suggestions, min, max }: { initial: string; suggestions: string[]; min: number; max: number }) {
  const t = useTranslations("bio");
  const tp = useTranslations("page");
  const tx = useTranslations("content");
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (value: string) =>
    start(async () => {
      setProblem(null);
      const r = await saveBio(value).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (r.ok) {
        void notify(tp("saved"));
        router.push("/host");
        router.refresh();
        return;
      }
      setProblem(r.problem === "short" ? t("short", { min }) : r.problem === "long" ? t("long", { max }) : r.problem === "content" ? tx(r.content.kind, { word: r.content.word }) : tp("failed"));
    });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(String(new FormData(e.currentTarget).get("text") ?? ""));
      }}
    >
      <BioBox initial={initial} suggestions={suggestions} min={min} max={max} onText={() => setProblem(null)} />
      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {problem}
        </p>
      )}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? tp("saving") : tp("save")}
      </Button>
    </form>
  );
}
