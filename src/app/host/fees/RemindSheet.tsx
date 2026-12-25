"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import type { PayItem } from "@/lib/fees/pay";
import { notify } from "@/lib/toast";

/** Which reminders WhatsApp was opened for today, on this phone only: the ids of the fees, never a name or a number. */
const KEY = "aangan-reminded";
const read = (day: string): string[] => {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { day?: string; ids?: unknown } | null;
    return v?.day === day && Array.isArray(v.ids) ? v.ids.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const write = (day: string, ids: string[]) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ day, ids }));
  } catch {
    // Private mode: it just isn't remembered.
  }
};

/**
 * ★4 · Remind all, one parent after another. She sees whom it goes to and what it says, opens WhatsApp, and finds the
 * next one here when she comes back. The app knows that WhatsApp opened, not that she sent it: so it says "opened".
 * A phone may close the app while WhatsApp is in front; then it goes on with the parents that are left.
 */
export function RemindSheet({ items, day, onClose }: { items: PayItem[]; /** Today in India. */ day: string; onClose: () => void }) {
  const t = useTranslations("remind");
  const tm = useTranslations("message");
  const tf = useTranslations("fees");
  const ta = useTranslations("attendance");
  // The list as it was when she started: it doesn't change under her finger while the screen behind it reloads.
  const [all] = useState(items);
  const [before, setBefore] = useState<string[]>(() => read(day));
  const [at, setAt] = useState(0);
  const [last, setLast] = useState<string | null>(null);
  const [opened, setOpened] = useState(0);
  const left = all.filter((i) => !before.includes(i.id));
  const now = left[at];

  const next = () => setAt((n) => n + 1);
  const wentOut = (i: PayItem) => {
    write(day, [...new Set([...read(day), i.id])]);
    // One moment later: the tap must reach WhatsApp with this parent's link before the next one takes its place.
    window.setTimeout(() => {
      setLast(i.to ?? i.name);
      setOpened((n) => n + 1);
      next();
    }, 250);
  };

  const lastLine = last && (
    <p className="flex items-start gap-2 text-body font-semibold text-success-ink" role="status" data-testid="remind-opened">
      <Check className="mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />
      <span className="min-w-0 break-words">{t("opened", { name: last })}</span>
    </p>
  );
  const again = before.length > 0 && all.some((i) => before.includes(i.id)) && (
    <div data-testid="remind-today">
      <p className="text-small text-ink-2">{t("today", { n: all.length - left.length })}</p>
      <button
        type="button"
        onClick={() => {
          write(day, read(day).filter((id) => !all.some((i) => i.id === id)));
          setBefore([]);
          setAt(0);
          setLast(null);
          setOpened(0);
        }}
        className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4"
        data-testid="remind-again"
      >
        {t("again")}
      </button>
    </div>
  );

  if (!now)
    return (
      <BottomSheet open onOpenChange={onClose} title={t("done")} footer={<div className="pb-3"><Button type="button" onClick={onClose} data-testid="remind-close">{t("close")}</Button></div>}>
        <div className="space-y-3" data-testid="remind-done">
          {(opened > 0 || left.length > 0) && <p className="text-body text-ink" role="status">{opened > 0 ? t("count", { n: opened }) : t("none")}</p>}
          {again}
        </div>
      </BottomSheet>
    );

  const { ask, name } = now;
  return (
    <BottomSheet
      open
      onOpenChange={onClose}
      title={`${name} · ${now.money}`}
      footer={
        <div className="space-y-2 pb-3">
          <Button asChild variant="whatsapp">
            {/* A plain link, a new one for each parent (key): on iPhone nothing may stand between the tap and WhatsApp. */}
            <a key={now.id} href={whatsappMessaging.whatsappLink(ask!.text, ask!.phone)} target="_blank" rel="noopener noreferrer" onClick={() => wentOut(now)} data-testid="remind-next">
              <MessageCircle aria-hidden />
              {t(at < left.length - 1 ? "next" : "last")}
            </a>
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" size="md" onClick={() => void copyText(ask!.text).then((ok) => notify(tm(ok ? "copied" : "copyFailed")))} data-testid="remind-copy">
              <Copy aria-hidden />
              {tf("upiCopy")}
            </Button>
            <Button type="button" variant="secondary" size="md" onClick={next} data-testid="remind-skip">
              {t("skip")}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3" data-testid="remind" data-at={at + 1} data-of={left.length}>
        <div className="flex items-center gap-3">
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-pill bg-brand-tint" aria-hidden>
            <span className="progress-fill block h-full origin-left rounded-pill bg-brand" style={{ ["--fill" as string]: at / left.length }} />
          </span>
          <span className="shrink-0 text-small font-semibold text-ink-2 tabular-nums">
            {at + 1} / {left.length}
          </span>
        </div>
        {lastLine || again}
        {now.to && <p className="break-words text-body text-ink-2">{t.rich("to", { name: now.to, b: (c) => <b className="text-ink">{c}</b> })}</p>}
        <p className="rounded-card bg-surface p-4 text-body break-words whitespace-pre-line text-ink shadow-card select-text" data-testid="remind-text">{ask!.text}</p>
        <p className="text-small text-ink-3">{ta("tellNote")}</p>
      </div>
    </BottomSheet>
  );
}
