"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/toast";
import { saveBio } from "./actions";

/**
 * Bio (multi-line, tap a sentence to ADD it) or When (one line, tap an example to START from it).
 * Templates over blank forms (aangan-ui §1). Uncontrolled box: text typed before the page finished
 * loading (slow phones, WebKit) survives hydration.
 */
export function TextForm({ kind, initial, suggestions, min, max }: { kind: "bio"; initial: string; suggestions: string[]; min: number; max: number }) {
  const t = useTranslations(kind);
  const tp = useTranslations("page");
  const tc = useTranslations("catalog");
  const router = useRouter();
  const ids = useId();
  const box = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [count, setCount] = useState(initial.length);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => setCount(box.current?.value.length ?? 0), []);

  const use = (s: string) => {
    const el = box.current;
    if (!el) return;
    if (kind === "bio") {
      const cur = el.value.trim();
      el.value = (cur ? `${cur} ${s}` : s).slice(0, max);
    } else el.value = s.slice(0, max);
    setCount(el.value.length);
    setProblem(null);
    el.focus();
    // Put the cursor on "…" when the sentence has a blank to fill.
    const gap = el.value.lastIndexOf("…");
    if (gap >= 0) el.setSelectionRange(gap, gap + 1);
  };

  const save = (value: string) =>
    start(async () => {
      setProblem(null);
      const r = await saveBio(value);
      if (r.ok) {
        void notify(tp("saved"));
        router.push("/host");
        router.refresh();
        return;
      }
      setProblem(r.problem === "short" ? t("short", { min }) : r.problem === "long" ? t("long", { max }) : r.problem === "flat" ? tp("noFlat") : r.problem === "phone" ? tp("noPhone") : r.problem === "nogo" ? tc("errNoGo") : r.problem === "made_food" ? tc("errFood") : tp("failed"));
    });

  const boxClass = "w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-3 text-body text-ink outline-none focus:border-brand";

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(String(new FormData(e.currentTarget).get("text") ?? ""));
      }}
    >
      <div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => use(s)}
              // A sentence that no longer fits would be cut off mid-word: not offered then (S7b audit).
              disabled={kind === "bio" && count + s.length + 1 > max}
              className="pressable inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-chip border border-brand/30 bg-brand-tint px-3 py-2 text-left text-small font-medium text-brand disabled:opacity-40"
            >
              <Plus className="size-4 shrink-0" aria-hidden />
              <span className="break-words">{s}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor={`${ids}-text`} className="block text-body font-semibold text-ink">
          {t("label")}
        </label>
        {kind === "bio" ? (
          <textarea
            ref={box}
            id={`${ids}-text`}
            name="text"
            rows={6}
            maxLength={max}
            // Grows with the text where the browser can (Chrome/Android); a fixed box cut its last line in half.
            defaultValue={initial}
            onChange={(e) => setCount(e.target.value.length)}
            aria-describedby={`${ids}-hint`}
            className={`${boxClass} field-sizing-content min-h-40`}
          />
        ) : (
          <input
            ref={box}
            id={`${ids}-text`}
            name="text"
            maxLength={max}
            defaultValue={initial}
            autoComplete="off"
            onChange={(e) => setCount(e.target.value.length)}
            aria-describedby={`${ids}-hint`}
            className={`${boxClass} min-h-[52px]`}
          />
        )}
        <p id={`${ids}-hint`} className="text-small text-ink-3">
          {kind === "bio" ? t("hint", { min, count, max }) : t("hint", { count, max })}
        </p>
      </div>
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
