"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * "About you": sentences to tap, then her own words (templates over blank forms, aangan-ui §1). The box is not controlled
 * by React: text typed before the page finished loading (slow phones, WebKit) stays. `onText` hears every change.
 */
export function BioBox({ initial, kept, suggestions, min, max, rows = 6, wrong = false, onText }: { initial: string; /** What stood here before the app was closed. */ kept?: () => string | undefined; suggestions: string[]; min: number; max: number; rows?: number; wrong?: boolean; onText?: (text: string) => void }) {
  const t = useTranslations("bio");
  const ids = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [count, setCount] = useState(initial.length);

  const now = (el: HTMLTextAreaElement) => {
    setCount(el.value.length);
    onText?.(el.value);
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const before = kept?.();
    if (before && el.value === initial) el.value = before.slice(0, max);
    now(el);
    // Once: from here on every letter is heard as it is typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const use = (s: string) => {
    const el = box.current;
    if (!el) return;
    const cur = el.value.trim();
    el.value = (cur ? `${cur} ${s}` : s).slice(0, max);
    now(el);
    el.focus();
    // Put the cursor on "…" when the sentence has a blank to fill.
    const gap = el.value.lastIndexOf("…");
    if (gap >= 0) el.setSelectionRange(gap, gap + 1);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => use(s)}
            // A sentence that no longer fits would be cut off mid-word: not offered then (S7b audit).
            disabled={count + s.length + 1 > max}
            className="pressable inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-pill bg-brand-tint px-3 py-2 text-left text-small font-medium text-brand disabled:opacity-40"
          >
            <Plus className="size-4 shrink-0" aria-hidden />
            <span className="break-words">{s}</span>
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <label htmlFor={`${ids}-text`} className="block text-body font-semibold text-ink">
          {t("label")}
        </label>
        <textarea
          ref={box}
          id={`${ids}-text`}
          name="text"
          rows={rows}
          maxLength={max}
          // Grows with the text where the browser can (Chrome/Android); a fixed box cut its last line in half.
          defaultValue={initial}
          onChange={(e) => now(e.target)}
          aria-invalid={wrong}
          aria-describedby={`${ids}-hint`}
          className={cn("field-sizing-content w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger", rows > 4 ? "min-h-40" : "min-h-28")}
        />
        <p id={`${ids}-hint`} className="text-small text-ink-3">
          {t("hint", { min, count, max })}
        </p>
      </div>
    </div>
  );
}
