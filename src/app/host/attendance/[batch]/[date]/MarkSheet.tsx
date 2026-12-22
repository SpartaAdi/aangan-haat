"use client";

import { CalendarDays, Check, ChevronDown, MessageCircle, Plus, RotateCw, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { track } from "@/lib/adapters/analytics/track";
import type { OtherRow, SheetRow } from "@/lib/attendance/load";
import { allPresentChanges } from "@/lib/attendance/host-notices";
import { counts, nextMark, REASONS, type IsoDate, type Reason } from "@/lib/attendance/rules";
import { notify, TOAST_HOST_EVENT } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { MarkChange, SaveMarksResult } from "../../actions";
import type { MakeupCtx } from "./MakeupSheet";

// The batch / date pickers load on first open (Vaul + the lists), so the screen itself stays small.
// S9d: each sheet starts downloading when its button is pressed or focused; the Undo bar's code on the first touch of
// the screen (below). Never on load: the 170 KB first-load rule.
const loadPickers = () => import("./Pickers");
const Pickers = dynamic(() => loadPickers().then((m) => m.Pickers), { ssr: false });
// S6b: the make-up picker (and its "full that day" question) loads on first open.
const loadMakeup = () => import("./MakeupSheet");
const MakeupSheet = dynamic(() => loadMakeup().then((m) => m.MakeupSheet), { ssr: false });
// The Undo bar: the first touch asks the app's toast host (components/aangan/ToasterLazy) to load and mount now; it
// draws nothing until a toast, and the first Undo bar then doesn't wait for Sonner (9.9 KB).
const warmToasts = () => void dispatchEvent(new Event(TOAST_HOST_EVENT));
// Only needed when a parent's notice is on the list / nobody comes that day: loaded then, not before.
const SeenMarker = dynamic(() => import("../../SeenMarker").then((m) => m.SeenMarker), { ssr: false });
const EmptyState = dynamic(() => import("@/components/aangan/EmptyState").then((m) => m.EmptyState));
// S6b: Undo messages on this screen sit at the bottom, just above the button bar (Aditya, 10 Dec, pick 1a).
const BOTTOM = { position: "bottom-center" } as const;

export type Row = SheetRow & { failed?: boolean };
export type PickerBatch = { id: string; name: string; when: string; days: number[] };

// The button bar's two buttons: the shared Button's exact classes (components/ui/button.tsx, size lg), written out
// so this screen doesn't load Radix Slot + cva for two buttons (S6b, 170 KB budget after the first tap).
const BAR_BTN =
  "pressable inline-flex min-h-[52px] w-full select-none items-center justify-center gap-2 rounded-card px-5 py-3 text-center text-body font-semibold leading-tight [&_svg]:size-5 [&_svg]:shrink-0";
const BAR_PRIMARY = "bg-brand text-white shadow-card hover:bg-brand-press active:bg-brand-press";
const BAR_SECONDARY = "border-[1.5px] border-brand bg-surface text-brand hover:bg-brand-tint active:bg-brand-tint";
const BAR_WHATSAPP = "bg-whatsapp text-white shadow-card active:brightness-95";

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
  dayShort,
  dayName,
  onBatchDay,
  rows: initial,
  others: initialOthers,
  capacity,
  batches,
  makeupText,
  save,
  base,
}: {
  batch: PickerBatch;
  date: IsoDate;
  today: IsoDate;
  dateText: string;
  /** "Mon, 14 Dec" (for "Kathak is full on Mon, 14 Dec"). */
  dayShort: string;
  dayName: string;
  onBatchDay: boolean;
  rows: SheetRow[];
  others: OtherRow[];
  capacity: number;
  batches: PickerBatch[];
  locale: Locale;
  /** S9c V-11 / M-1: the make-up link's words and the line under it, rendered on the server ([label, note]). */
  makeupText?: [React.ReactNode, React.ReactNode];
  /** S13c: the save, already tied on the server to one class of one date (saveMarks or saveSlotMarks), so a mark, Undo
      or "All present" can only ever reach the class this screen was opened for. No make-ups in a second class. */
  save: (changes: MarkChange[]) => Promise<SaveMarksResult>;
  /** This screen's address ("Tell parents" lives under it). */
  base: string;
}) {
  const t = useTranslations("attendance");
  const [rows, setRows] = useState<Row[]>(initial);
  // Saves go one after another, in tap order, so a later tap can never be overtaken by an earlier one.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const tracked = useRef(false);
  // null = never opened (picker code not loaded yet).
  const [picker, setPicker] = useState<{ kind: "date" | "batch"; open: boolean } | null>(null);
  const [others, setOthers] = useState<OtherRow[]>(initialOthers);
  // null = never opened (make-up code not loaded yet).
  const [makeup, setMakeup] = useState<boolean | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const c = counts(rows);
  // S10d 3.9: children whose parent sent a note today come first (not pre-marked); otherwise the saved order.
  const shown = rows.some((r) => r.notice) ? [...rows].sort((a, b) => Number(!!b.notice) - Number(!!a.notice)) : rows;
  // S10d 3.8: "Mark other {n} present": n = the children the button marks present (noted Absent / On leave go absent).
  const otherN = rows.filter((r) => r.status === null && !(r.notice && (r.notice.kind === "absent" || r.notice.kind === "leave"))).length;
  const showBar = rows.length > 0 && (c.unmarked > 0 || c.absent > 0);

  // The bottom Undo message sits above the button bar: tell the toast host the bar's height (safe area included).
  useEffect(() => {
    const root = document.documentElement.style;
    const el = bar.current;
    if (!el) {
      root.removeProperty("--toast-above");
      return;
    }
    // S10d: the bar now sits on top of the host bar, so toasts go above both.
    const set = () => root.setProperty("--toast-above", `calc(${el.offsetHeight}px + var(--host-nav-h, 0px))`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty("--toast-above");
    };
  }, [showBar]);

  const nameOf = (r: Pick<SheetRow, "child" | "parent" | "tail">) => r.child ?? r.parent ?? t("noName", { tail: r.tail ?? "" });
  const band = (b: string) => (b === "adults" ? t("adults") : t("ages", { band: b.replace("-", "–") }));

  const noticeLine = (r: Row) =>
    !r.notice
      ? null
      : [t(r.notice.kind === "late" ? "parentLate" : r.notice.kind === "absent" ? "parentAbsent" : "parentLeave"), r.notice.reason ? t(`reasons.${r.notice.reason}`) : null]
          .filter(Boolean)
          .join(" · ");

  const apply = (changes: MarkChange[]) =>
    setRows((cur) =>
      cur.map((r) => {
        const ch = changes.find((x) => x.e === r.e);
        return ch ? { ...r, status: ch.s, reason: ch.r, reason_by: ch.r ? (ch.b ?? (r.reason_by === "parent" && r.reason === ch.r ? "parent" : "host")) : null } : r;
      }),
    );

  const send = (changes: MarkChange[]) => {
    const ids = new Set(changes.map((x) => x.e));
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        ok = (await save(changes)).ok;
      } catch {
        ok = false;
      }
      // Never lose a tap silently: a failed save stays on screen as "Not saved · Retry".
      setRows((cur) => cur.map((r) => (ids.has(r.e) ? { ...r, failed: !ok } : r)));
      if (ok && !tracked.current) {
        tracked.current = true;
        track("attendance_marked");
      }
    });
  };

  /** Every change: show it now, save it, offer Undo for 5 s. */
  const commit = (changes: MarkChange[], before: MarkChange[], message: string) => {
    apply(changes);
    send(changes);
    void notify(message, {
      ...BOTTOM,
      duration: 5000,
      action: {
        label: t("undo"),
        onClick: () => {
          apply(before);
          send(before);
          void notify(t("undone"), { ...BOTTOM, duration: 2000 });
        },
      },
    });
  };

  const toggle = (r: Row) => {
    const s = nextMark(r.status);
    commit([{ e: r.e, s, r: null }], [undoOf(r)], t(s === "present" ? "toastPresent" : "toastAbsent", { name: nameOf(r) }));
  };

  // The earlier state of a row, for Undo (a parent's reason goes back as the parent's).
  const undoOf = (r: Row): MarkChange => ({ e: r.e, s: r.status, r: r.reason, ...(r.reason && r.reason_by === "parent" ? { b: "parent" as const } : {}) });

  // All present (Aditya, 10 Dec, Q1 a): a child whose parent said Absent today / On leave is marked Absent with the
  // parent's reason; Running late → present.
  const allPresent = () => {
    const changes = allPresentChanges(rows);
    if (!changes.length) return;
    commit(
      changes,
      changes.map((x) => ({ e: x.e, s: null, r: null })),
      t("toastAll", { n: changes.filter((x) => x.s === "present").length }),
    );
  };

  // S6b: make-up add / remove / undo live in the make-up chunk (loaded on first use, not before the first tap).
  const mk: MakeupCtx = { batchId: batch.id, date, t, nameOf, setRows, setOthers };
  const dropMakeup = (r: Row) => void import("./MakeupSheet").then((m) => m.dropMakeup(mk, r, true));

  const setReason = (r: Row, k: Reason) => {
    const next = r.reason === k ? null : k;
    commit([{ e: r.e, s: "absent", r: next }], [undoOf(r)], t(next ? "toastReason" : "toastReasonCleared"));
  };

  // S10c Q3: "Not marked" clears the mark (same save path as Undo: status null). Never sends an alert.
  const clear = (r: Row) => commit([{ e: r.e, s: null, r: null }], [undoOf(r)], t("toastCleared", { name: nameOf(r) }));

  const retry = (r: Row) => send([undoOf(r)]);

  // S9d · preload on intent: pressing a sheet's button starts its download; once it's in, the sheet is mounted closed
  // (draws nothing), so the tap only opens it (React holds a lazy part back ~300 ms on its first reveal).
  const warmPickers = () => void loadPickers().then(() => setPicker((p) => p ?? { kind: "date", open: false }), () => {});
  const warmMakeup = () => void loadMakeup().then(() => setMakeup((m) => m ?? false), () => {});

  return (
    <>
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-48" onPointerDownCapture={warmToasts}>
        <header className="rounded-card bg-surface p-4 shadow-card">
          <button
            onPointerDown={warmPickers}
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
            onPointerDown={warmPickers}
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
            {shown.map((r) => {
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
                      {r.status === "present" ? <Check className="size-6" strokeWidth={3} /> : r.status === "absent" ? <X className="size-6" strokeWidth={3} /> : <span className="block size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block break-words text-body-strong", r.child || r.parent ? "text-ink" : "text-ink-3")} data-testid="att-name">
                        {nameOf(r)}
                      </span>
                      <span className="block text-small text-ink-2">
                        {band(r.age_band)}
                        {r.trial && <span className="ml-2 rounded-chip bg-chip-neutral px-1.5 py-0.5 font-semibold text-ink-2">{t("trial")}</span>}
                        {r.makeup && (
                          <span className="ml-2 rounded-chip bg-brand-tint px-1.5 py-0.5 font-semibold text-brand" data-testid="att-makeup">
                            {t("makeupLabel")}
                          </span>
                        )}
                      </span>
                      {r.notice && (
                        <span className="mt-0.5 flex items-start gap-1 break-words text-small font-semibold text-ink" data-testid="att-notice" data-kind={r.notice.kind}>
                          <MessageCircle className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                          {noticeLine(r)}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-chip px-2 py-1 text-small font-semibold",
                        r.status === "present" ? "bg-success/10 text-success-ink" : r.status === "absent" ? "bg-danger/10 text-danger" : "bg-chip-neutral text-ink-3",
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
                      <span className="w-full text-small font-semibold text-ink-3">
                        {t("reasonLabel")}
                        {r.reason && r.reason_by === "parent" && <span data-testid="reason-from-parent"> · {t("reasonFromParent")}</span>}
                      </span>
                      {[...REASONS, null].map((k) => (
                        <button key={k ?? "none"} type="button" aria-pressed={!!k && r.reason === k} onClick={() => (k ? setReason(r, k) : clear(r))} className={chip(!!k && r.reason === k)} data-testid={`reason-${k ?? "none"}`}>
                          {k ? t(`reasons.${k}`) : t("notMarked")}
                        </button>
                      ))}
                    </div>
                  )}
                  {r.makeup && (
                    <button
                      type="button"
                      onClick={() => dropMakeup(r)}
                      className="pressable mx-3 mb-3 inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4"
                      data-testid="remove-makeup"
                    >
                      {t("removeMakeup")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {rows.some((r) => r.notice) && <SeenMarker ids={rows.flatMap((r) => (r.notice ? [r.notice.id] : []))} />}
        {/* S9c V-11 / M-1: plain words; nobody left to add → greyed, no empty sheet. The line under it comes from the
            server (makeupText) and CSS picks which sentence shows (and greys a disabled text link, globals.css), so this
            screen's code stays the same size (+0 KB rule). */}
        {makeupText && (
          <>
            <button
              onPointerDown={warmMakeup}
              type="button"
              onClick={() => setMakeup(true)}
              disabled={!others.length}
              className="pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand underline underline-offset-4"
              data-testid="add-makeup"
            >
              <Plus className="size-5" aria-hidden />
              {makeupText[0]}
            </button>
            {makeupText[1]}
          </>
        )}
      </main>

      {showBar && (
        <div ref={bar} className="above-host-nav fixed inset-x-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm" data-testid="att-bar">
          <div className="mx-auto max-w-lg space-y-2 pb-3">
            {c.absent > 0 && (
              // A plain link: the list loads only when opened.
              <Link
                href={`${base}/tell`}
                prefetch={false}
                className={cn(BAR_BTN, c.unmarked > 0 ? BAR_SECONDARY : BAR_WHATSAPP)}
                data-slot="button"
                data-testid="tell-parents"
              >
                <MessageCircle aria-hidden />
                {t("tell", { n: c.absent })}
              </Link>
            )}
            {c.unmarked > 0 && (
              <button type="button" onClick={allPresent} className={cn(BAR_BTN, BAR_PRIMARY)} data-slot="button" data-testid="all-present">
                <Check aria-hidden />
                {otherN > 0 ? t("markOther", { n: otherN }) : t("allPresent")}
              </button>
            )}
          </div>
        </div>
      )}

      {makeup !== null && (
        <MakeupSheet
          open={makeup}
          onOpenChange={setMakeup}
          others={others}
          batchId={batch.id}
          batchName={batch.name}
          date={date}
          dateText={dayShort}
          listed={rows.length}
          capacity={capacity}
          nameOf={nameOf}
          band={band}
          ctx={mk}
        />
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
