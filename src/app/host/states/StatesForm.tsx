"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { HostStateKey } from "@/lib/host/rules";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveHostStates } from "../actions";

/** Tick-boxes as big rows. "None of these" clears the others (and ticking one clears it). */
export function StatesForm({ keys, initial, answered }: { keys: HostStateKey[]; initial: HostStateKey[] | null; answered: boolean }) {
  const t = useTranslations("states");
  const tp = useTranslations("page");
  const router = useRouter();
  const [picked, setPicked] = useState<HostStateKey[]>(initial ?? []);
  const [none, setNone] = useState(answered && (initial ?? []).length === 0);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = (k: HostStateKey) => {
    setProblem(null);
    setNone(false);
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  };

  const save = () => {
    if (!none && picked.length === 0) return setProblem(t("pick"));
    start(async () => {
      const r = await saveHostStates(none ? [] : picked);
      if (!r.ok) return setProblem(tp("failed"));
      void notify(tp("saved"));
      router.push("/host");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-2" role="group" aria-label={t("title")}>
        {keys.map((k) => (
          <li key={k}>
            <Row checked={picked.includes(k) && !none} onClick={() => toggle(k)} label={t(`items.${k}`)} />
          </li>
        ))}
        <li className="pt-2">
          <Row
            checked={none}
            onClick={() => {
              setProblem(null);
              setNone((v) => !v);
              setPicked([]);
            }}
            label={t("none")}
          />
        </li>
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

function Row({ checked, onClick, label }: { checked: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className={cn(
        "pressable flex min-h-14 w-full items-center gap-3 rounded-card border-[1.5px] bg-surface px-4 py-3 text-left text-body text-ink",
        checked ? "border-brand bg-brand-tint" : "border-line",
      )}
    >
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-chip border-[1.5px]", checked ? "border-brand bg-brand text-white" : "border-ink-3/50")}>
        {checked && <Check className="size-4" strokeWidth={3} aria-hidden />}
      </span>
      <span className="break-words">{label}</span>
    </button>
  );
}
