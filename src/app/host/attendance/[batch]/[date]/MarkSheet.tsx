"use client";

import { CalendarDays, Check, ChevronDown, Circle, MessageCircle, RotateCw, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { EmptyState } from "@/components/aangan/EmptyState";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { getAnalytics } from "@/lib/adapters/analytics";
import type { SheetRow } from "@/lib/attendance/load";
import { counts, nextMark, REASONS, type IsoDate, type Reason } from "@/lib/attendance/rules";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveMarks, type MarkChange } from "../../actions";

// The batch / date pickers load on first open (Vaul + the lists), so the screen itself stays small.
const Pickers = dynamic(() => import("./Pickers").then((m) => m.Pickers), { ssr: false });

type Row = SheetRow & { failed?: boolean };
export type PickerBatch = { id: string; name: string; when: string; days: number[] };

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-danger bg-danger text-white" : "border-ink-3/40 bg-surface text-ink",
  );

export function MarkSheet({
  batch,
  date,
  today,
  dateText,
  dayName,
  onBatchDay,
  rows: initial,
  batches,
}: {
  batch: PickerBatch;
  date: IsoDate;
  today: IsoDate;
  dateText: string;
  dayName: string;
  onBatchDay: boolean;
  rows: SheetRow[];
  batches: PickerBatch[];
  locale: Locale;
}) {
  const t = useTranslations("attendance");
  const [rows, setRows] = useState<Row[]>(initial);
  // Saves go one after another, in tap order, so a later tap can never be overtaken by an earlier one.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const tracked = useRef(false);
  // null = never opened (picker code not loaded yet).
  const [picker, setPicker] = useState<{ kind: "date" | "batch"; open: boolean } | null>(null);
  const c = counts(rows);

  const nameOf = (r: SheetRow) => r.child ?? r.parent ?? t("noName", { tail: r.tail ?? "" });
  const band = (b: string) => (b === "adults" ? t("adults") : t("ages", { band: b.replace("-", "–") }));

  const apply = (changes: MarkChange[]) =>
    setRows((cur) =>
      cur.map((r) => {
        const ch = changes.find((x) => x.e === r.e);
        return ch ? { ...r, status: ch.s, reason: ch.r } : r;
      }),
    );

  const send = (changes: MarkChange[]) => {
    const ids = new Set(changes.map((x) => x.e));
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        ok = (await saveMarks(batch.id, date, changes)).ok;
      } catch {
        ok = false;
      }
      // Never lose a tap silently: a failed save stays on screen as "Not saved · Retry".
      setRows((cur) => cur.map((r) => (ids.has(r.e) ? { ...r, failed: !ok } : r)));
      if (ok && !tracked.current) {
        tracked.current = true;
        getAnalytics().track("attendance_marked");
      }
    });
  };

  /** Every change: show it now, save it, offer Undo for 5 s. */
  const commit = (changes: MarkChange[], before: MarkChange[], message: string) => {
    apply(changes);
    send(changes);
    void notify(message, {
      duration: 5000,
      action: {
        label: t("undo"),
        onClick: () => {
          apply(before);
          send(before);
          void notify(t("undone"), { duration: 2000 });
        },
      },
    });
  };

  const toggle = (r: Row) => {
    const s = nextMark(r.status);
    commit([{ e: r.e, s, r: null }], [{ e: r.e, s: r.status, r: r.reason }], t(s === "present" ? "toastPresent" : "toastAbsent", { name: nameOf(r) }));
  };

  const allPresent = () => {
    const targets = rows.filter((r) => r.status === null);
    if (!targets.length) return;
    commit(
      targets.map((r) => ({ e: r.e, s: "present", r: null })),
      targets.map((r) => ({ e: r.e, s: null, r: null })),
      t("toastAll", { n: targets.length }),
    );
  };

  const setReason = (r: Row, k: Reason) => {
    const next = r.reason === k ? null : k;
    commit([{ e: r.e, s: "absent", r: next }], [{ e: r.e, s: "absent", r: r.reason }], t(next ? "toastReason" : "toastReasonCleared"));
  };

  const retry = (r: Row) => send([{ e: r.e, s: r.status, r: r.reason }]);

  return (
    <>
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-48">
        <header className="rounded-card bg-surface p-4 shadow-card">
          <button
            type="button"
            onClick={() => setPicker({ kind: "batch", open: true })}
            className="pressable -mx-1 flex min-h-11 w-full items-center gap-1 rounded-chip px-1 text-left"
            aria-label={`${batch.name}. ${t("changeBatch")}`}
            data-testid="batch-switch"
          >
            <h1 className="min-w-0 flex-1 break-words font-display text-h2 text-ink">{batch.name}</h1>
            <ChevronDown className="size-5 shrink-0 text-brand" aria-hidden />
          </button>
          <p className="text-small text-ink-2">{batch.when}</p>
          <button
            type="button"
            onClick={() => setPicker({ kind: "date", open: true })}
            className="pressable mt-2 inline-flex min-h-11 items-center gap-2 rounded-chip border-[1.5px] border-brand/30 bg-brand-tint px-3 text-body font-semibold text-brand"
            aria-label={`${dateText}. ${t("changeDate")}`}
            data-testid="date-switch"
          >
            <CalendarDays className="size-5" aria-hidden />
            <span data-testid="date-text">{dateText}</span>
            <ChevronDown className="size-4" aria-hidden />
          </button>
          {rows.length > 0 && (
            <>
              <p className="mt-3 text-body-strong text-ink" aria-live="polite" data-testid="att-counter">
                {t("counter", c)}
              </p>
              <p className="mt-0.5 text-small text-ink-3">{t("hint")}</p>
            </>
          )}
        </header>

        {rows.length === 0 ? (
          <EmptyState
            icon={<CalendarDays />}
            title={t("noneTitle")}
            tips={[...(onBatchDay ? [] : [t("noneTip1", { day: dayName })]), t("noneTip2")]}
            cta={{ label: t("goToday"), href: date === today ? "/host/today" : `/host/attendance/${batch.id}/${today}` }}
          />
        ) : (
          <ul className="space-y-2" data-testid="att-list">
            {rows.map((r) => {
              const word = r.status === "present" ? t("present") : r.status === "absent" ? t("absent") : t("notMarked");
              return (
                <li key={r.e} className={cn("rounded-card bg-surface shadow-card", r.status === "absent" && "ring-1 ring-danger/30")} data-testid="att-row" data-status={r.status ?? "none"}>
                  <button type="button" onClick={() => toggle(r)} className="pressable flex min-h-16 w-full items-center gap-3 p-3 text-left" aria-label={`${nameOf(r)}: ${word}`}>
                    <span
                      key={r.status ?? "none"}
                      aria-hidden
                      className={cn(
                        "pop-in grid size-10 shrink-0 place-items-center rounded-pill",
                        r.status === "present" ? "bg-success text-white" : r.status === "absent" ? "bg-danger text-white" : "border-2 border-dashed border-ink-3/50 text-ink-3",
                      )}
                    >
                      {r.status === "present" ? <Check className="size-6" strokeWidth={3} /> : r.status === "absent" ? <X className="size-6" strokeWidth={3} /> : <Circle className="size-4 opacity-0" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block break-words text-body-strong", r.child || r.parent ? "text-ink" : "text-ink-3")} data-testid="att-name">
                        {nameOf(r)}
                      </span>
                      <span className="block text-small text-ink-2">
                        {band(r.age_band)}
                        {r.trial && <span className="ml-2 rounded-chip bg-chip-neutral px-1.5 py-0.5 font-semibold text-ink-2">{t("trial")}</span>}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-chip px-2 py-1 text-small font-semibold",
                        r.status === "present" ? "bg-success/10 text-success" : r.status === "absent" ? "bg-danger/10 text-danger" : "bg-chip-neutral text-ink-3",
                      )}
                      data-testid="att-word"
                    >
                      {word}
                    </span>
                  </button>
                  {r.failed && (
                    <button
                      type="button"
                      onClick={() => retry(r)}
                      className="pressable mx-3 mb-3 inline-flex min-h-11 items-center gap-2 rounded-chip bg-danger/10 px-3 text-body font-semibold text-danger"
                      data-testid="att-retry"
                    >
                      <RotateCw className="size-4" aria-hidden />
                      {t("notSaved")} · {t("retry")}
                    </button>
                  )}
                  {r.status === "absent" && (
                    <div className="flex flex-wrap items-center gap-2 px-3 pb-3" role="group" aria-label={`${nameOf(r)}: ${t("reasonLabel")}`}>
                      <span className="w-full text-small font-semibold text-ink-3">{t("reasonLabel")}</span>
                      {REASONS.map((k) => (
                        <button key={k} type="button" aria-pressed={r.reason === k} onClick={() => setReason(r, k)} className={chip(r.reason === k)} data-testid={`reason-${k}`}>
                          {t(`reasons.${k}`)}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {rows.length > 0 && (c.unmarked > 0 || c.absent > 0) && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm">
          <div className="mx-auto max-w-lg space-y-2 pb-3">
            {c.absent > 0 && (
              // A plain link: the list loads only when opened.
              <Button asChild variant={c.unmarked > 0 ? "secondary" : "whatsapp"}>
                <Link href={`/host/attendance/${batch.id}/${date}/tell`} prefetch={false} data-testid="tell-parents">
                  <MessageCircle aria-hidden />
                  {t("tell", { n: c.absent })}
                </Link>
              </Button>
            )}
            {c.unmarked > 0 && (
              <Button type="button" onClick={allPresent} data-testid="all-present">
                <Check aria-hidden />
                {t("allPresent")}
              </Button>
            )}
          </div>
        </div>
      )}

      {picker !== null && (
        <Pickers
          kind={picker.kind}
          open={picker.open}
          onOpenChange={(o) => setPicker({ ...picker, open: o })}
          batches={batches}
          batchId={batch.id}
          date={date}
          today={today}
        />
      )}
    </>
  );
}
