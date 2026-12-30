"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { cleanTimings, NOTE_MAX, timingsValid, type Timings } from "@/lib/host/timings";
import { notify } from "@/lib/toast";
import { saveTimings } from "../actions";
import { WhenFields } from "./WhenFields";

/** My page › When: the picks and Save. */
export function WhenForm({ type, initial }: { type: BusinessType; initial: Timings | null }) {
  const t = useTranslations("when");
  const tp = useTranslations("page");
  const tx = useTranslations("content");
  const router = useRouter();
  const [v, setV] = useState<Timings>(initial ?? { mode: "times", days: [] });
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () => {
    const clean = cleanTimings(v);
    if (!timingsValid(clean)) return setProblem(clean.note && clean.note.length > NOTE_MAX ? t("long", { max: NOTE_MAX }) : t("needPick"));
    start(async () => {
      const r = await saveTimings(clean).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok) return setProblem(r.problem === "content" ? tx(r.content.kind, { word: r.content.word }) : r.problem === "empty" ? t("needPick") : tp("failed"));
      void notify(tp("saved"));
      router.push("/host");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <WhenFields
        type={type}
        value={v}
        onChange={(x) => {
          setProblem(null);
          setV(x);
        }}
      />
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
