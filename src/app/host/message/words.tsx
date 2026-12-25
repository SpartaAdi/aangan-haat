"use client";

import { Pencil, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { charsLeft, MESSAGE_MAX } from "@/lib/message/compose";
import { cn } from "@/lib/utils";

/** A message as the parent will see it. */
export function Bubble({ children, testId = "msg-ready" }: { children: ReactNode; testId?: string }) {
  return (
    <p className="rounded-card rounded-tl-chip bg-brand-tint px-4 py-3 text-body break-words whitespace-pre-line text-ink" data-testid={testId}>
      {children}
    </p>
  );
}

/**
 * The box she writes in. A plain box: what was typed before this code had loaded stays in it, and is sent. The number
 * under it follows what stands in the box.
 */
export function Words({ label, start = "", box, onText }: { label: string; start?: string; box?: RefObject<HTMLTextAreaElement | null>; onText?: (text: string) => void }) {
  const t = useTranslations("message");
  const inner = useRef<HTMLTextAreaElement>(null);
  const own = box ?? inner;
  const [left, setLeft] = useState(charsLeft(start));
  const seen = (v: string) => {
    setLeft(charsLeft(v));
    onText?.(v);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- once: read what was typed before this code ran
  useEffect(() => void (own.current?.value && seen(own.current.value)), []);
  return (
    <label className="block">
      <span className="mb-1.5 block text-body font-semibold text-ink">{label}</span>
      <textarea
        ref={own}
        name="text"
        defaultValue={start}
        onInput={(e) => seen(e.currentTarget.value)}
        rows={4}
        maxLength={MESSAGE_MAX + 50}
        placeholder={t("placeholder")}
        className="block min-h-32 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-3 text-body leading-relaxed text-ink outline-none focus:border-brand"
        data-testid="msg-text"
      />
      <span className={cn("mt-1 block text-right text-small", left < 0 ? "font-semibold text-danger" : "text-ink-3")} data-testid="msg-left">
        {left < 0 ? t("tooLong") : t("charsLeft", { n: left, max: MESSAGE_MAX })}
      </span>
    </label>
  );
}

/** "Parents get this": the ready message, which changes with the day and time. "Change the words" makes it her own. */
export function Ready({ text }: { text: string }) {
  const t = useTranslations("tell");
  /** The ready words she started from; null = still the ready message. */
  const [from, setFrom] = useState<string | null>(null);
  const small = "pressable -ml-1 inline-flex min-h-11 items-center gap-2 px-1 text-body font-semibold text-brand";
  if (from === null)
    return (
      <section className="space-y-1.5">
        <h2 className="text-body font-semibold text-ink">{t("ready")}</h2>
        <Bubble>{text}</Bubble>
        <button type="button" onClick={() => setFrom(text)} className={small} data-testid="msg-change">
          <Pencil className="size-4" aria-hidden />
          {t("change")}
        </button>
      </section>
    );
  return (
    <section>
      <Words label={t("ready")} start={from} />
      {from !== text && (
        <p role="status" className="mt-1 rounded-chip bg-wait px-3 py-2 text-body text-warn-ink" data-testid="msg-check">{t("checkWords")}</p>
      )}
      <button type="button" onClick={() => setFrom(null)} className={small} data-testid="msg-use-ready">
        <RotateCcw className="size-4" aria-hidden />
        {t("useReady")}
      </button>
    </section>
  );
}
