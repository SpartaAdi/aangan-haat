"use client";

import { Check, MessageCircle, RotateCw, UserPlus, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/adapters/analytics/track";
import type { OtherRow, SheetRow } from "@/lib/attendance/load";
import { allPresentChanges } from "@/lib/attendance/host-notices";
import { counts, nextMark, REASONS, type IsoDate, type Reason } from "@/lib/attendance/rules";
import { notify } from "@/lib/toast";
import { TOAST_HOST_EVENT } from "@/lib/toast-event";
import { cn } from "@/lib/utils";
import { optional } from "@/lib/optional";
import type { MarkChange, SaveMarksResult } from "../../actions";
import type { MakeupCtx } from "./MakeupSheet";

// R2a: the day and batch lists are in the page already (DaySheets), so they open without loading anything.
// S6b: the make-up picker (and its "full that day" question) loads on first open; S9d: the download starts when its
// button is pressed. The Undo bar's code comes on the first touch of the screen (below). Never on load: 170 KB rule.
const loadMakeup = () => import(/* webpackChunkName: "mark" */ "./MakeupSheet");
const MakeupSheet = dynamic(() => loadMakeup().then((m) => m.MakeupSheet), { ssr: false });
// The Undo bar: the first touch asks the app's toast host (components/aangan/ToasterLazy) to load and mount now; it
// draws nothing until a toast, and the first Undo bar then doesn't wait for Sonner (9.9 KB).
const warmToasts = () => void dispatchEvent(new Event(TOAST_HOST_EVENT));
// Only needed when a parent's notice is on the list / nobody comes that day: loaded then, not before.
const SeenMarker = dynamic(() => optional(import("../../SeenMarker").then((m) => m.SeenMarker)), { ssr: false });
const EmptyState = dynamic(() => import(/* webpackChunkName: "mark" */ "@/components/aangan/EmptyState").then((m) => m.EmptyState));
// S6b: Undo messages on this screen sit at the bottom, just above the button bar (Aditya, 10 Dec, pick 1a).
const BOTTOM = { position: "bottom-center" } as const;

export type Row = SheetRow & { failed?: boolean };

// The button bar's two buttons: the shared Button's exact classes (components/ui/button.tsx, size lg), written out
// so this screen doesn't load Radix Slot + cva for two buttons (S6b, 170 KB budget after the first tap).
const BAR_BTN =
  "pressable inline-flex min-h-[52px] w-full select-none items-center justify-center gap-2 rounded-card px-5 py-3 text-center text-body font-semibold leading-tight [&_svg]:size-5 [&_svg]:shrink-0";
const BAR_PRIMARY = "bg-brand text-white hover:bg-brand-press active:bg-brand-press";
const BAR_SECONDARY = "border-[1.5px] border-line bg-surface text-ink hover:bg-brand-tint active:bg-brand-tint";
const BAR_WHATSAPP = "bg-whatsapp text-white active:brightness-95";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-danger bg-danger text-white" : "border-field bg-surface text-ink",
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
  otherDay,
  makeupText,
  emptyIcon,
  save,
  base,
}: {
  batch: { id: string; name: string; when: string };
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
  /** "Other day": opens the list of days (DaySheets). */
  otherDay: React.ReactNode;
  /** S9c V-11 / M-1: the make-up link's words and the line under it, rendered on the server ([label, note]). */
  makeupText?: [React.ReactNode, React.ReactNode];
  /** The picture for "nobody on the list", drawn on the server: rarely needed, so not in this screen's code. */
  emptyIcon: React.ReactNode;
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
  const [others, setOthers] = useState<OtherRow[]>(initialOthers);
  // null = never opened (make-up code not loaded yet).
  const [makeup, setMakeup] = useState<boolean | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const c = counts(rows);
  // S10d 3.9: children whose parent sent a note today come first (not pre-marked); otherwise the saved order.
  const shown = rows.some((r) => r.notice) ? [...rows].sort((a, b) => Number(!!b.notice) - Number(!!a.notice)) : rows;
  // S10d 3.8: "Mark other {n} present": n = the children the button marks present (noted Absent / On leave go absent).
  const otherN = rows.filter((r) => r.status === null && !(r.notice && (r.notice.kind === "absent" || r.notice.kind === "leave"))).length;
  const showBar = rows.length > 0;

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
  // One age group for all of them stands in the line above; mixed ages stand on the names.
  const mixed = rows.some((r) => r.age_band !== rows[0]!.age_band);
  // Two names side by side, up to 12 of them. More names, or a long one: one under the other (CSS does the same for
  // Bigger text on a small phone).
  const one = rows.length > 12 || rows.some((r) => nameOf(r).length > 9);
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
  const dropMakeup = (r: Row) => void import(/* webpackChunkName: "mark" */ "./MakeupSheet").then((m) => m.dropMakeup(mk, r, true));

  const setReason = (r: Row, k: Reason) => {
    const next = r.reason === k ? null : k;
    commit([{ e: r.e, s: "absent", r: next }], [undoOf(r)], t(next ? "toastReason" : "toastReasonCleared"));
  };

  // S10c Q3: "Not marked" clears the mark (same save path as Undo: status null). Never sends an alert.
  const clear = (r: Row) => commit([{ e: r.e, s: null, r: null }], [undoOf(r)], t("toastCleared", { name: nameOf(r) }));

  const retry = (r: Row) => send([undoOf(r)]);

  // S9d · preload on intent: pressing the sheet's button starts its download; once it's in, the sheet is mounted closed
  // (draws nothing), so the tap only opens it (React holds a lazy part back ~300 ms on its first reveal).
  const warmMakeup = () => void loadMakeup().then(() => setMakeup((m) => m ?? false), () => {});

  return (
    <>
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-48" onPointerDownCapture={warmToasts}>
        <header>
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-body-strong text-ink">{rows.length > 0 && t(c.unmarked > 0 ? "hint" : "hintDone")}</p>
            {otherDay}
          </div>
          <p className="text-small text-ink-2">
            <span data-testid="date-text">{dateText}</span>
            {["", batch.when, ...(rows.length > 0 && !mixed ? [band(rows[0]!.age_band)] : [])].join(" · ")}
          </p>
          {rows.length > 0 && (
            <p className={cn("flex items-center gap-1.5 text-small font-semibold", c.unmarked > 0 ? "text-ink-2" : "text-success-ink")} aria-live="polite">
              {c.unmarked === 0 && <Check className="size-5 shrink-0" strokeWidth={3} aria-hidden />}
              <span data-testid="att-counter">{t("counter", c)}</span>
            </p>
          )}
        </header>

        {rows.length === 0 ? (
          <EmptyState
            icon={emptyIcon}
            title={t("noneTitle")}
            tips={[...(onBatchDay ? [] : [t("noneTip1", { day: dayName })]), t("noneTip2")]}
            cta={{ label: t("goToday"), href: date === today ? "/host/today" : `/host/attendance/${batch.id}/${today}` }}
          />
        ) : (
          <ul className="names" data-one={one || undefined} data-testid="att-list">
            {shown.map((r) => (
              // The cell keeps its place; what belongs to a marked name (reasons, remove) takes the full line under it.
              <li key={r.e} className="contents" data-testid="att-row" data-status={r.status ?? "none"}>
                <div className="name-cell">
                  <button type="button" onClick={() => toggle(r)} className="pressable flex w-full flex-1 items-center gap-2 px-2.5 py-1.5 text-left">
                    <span aria-hidden className="name-mark">
                      {r.status === "present" ? <Check className="size-4.5" strokeWidth={3} /> : r.status === "absent" ? <X className="size-4.5" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1 text-small leading-tight">
                      <span className={cn("block break-words text-body-strong leading-tight", r.child || r.parent ? "text-ink" : "text-ink-3")} data-testid="att-name">
                        {nameOf(r)}
                      </span>
                      {(r.trial || r.makeup || mixed) && (
                        <span className="block text-ink-2">
                          {r.trial && <b>{t("trial")} </b>}
                          {r.makeup && (
                            <b className="text-brand" data-testid="att-makeup">
                              {t("makeupLabel")}
                            </b>
                          )}
                          {mixed && ` ${band(r.age_band)}`}
                        </span>
                      )}
                      {r.notice && (
                        <span className="block break-words font-semibold text-warn-ink" data-testid="att-notice" data-kind={r.notice.kind}>
                          {noticeLine(r)}
                        </span>
                      )}
                      <span className={cn("block font-semibold", r.status === "present" ? "text-success-ink" : r.status ? "text-danger" : "sr-only")}>
                        <span data-testid="att-word">{t(r.status ?? "notMarked")}</span>
                        {r.reason && ` · ${t(`reasons.${r.reason}`)}`}
                      </span>
                    </span>
                  </button>
                  {r.failed && (
                    <button
                      type="button"
                      onClick={() => retry(r)}
                      className="pressable flex min-h-11 items-center justify-center gap-1.5 rounded-b-card bg-danger px-2 text-small font-semibold text-white"
                      data-testid="att-retry"
                    >
                      <RotateCw className="size-4 shrink-0" aria-hidden />
                      <span>
                        {t("notSaved")} · {t("retry")}
                      </span>
                    </button>
                  )}
                </div>
                {r.status === "absent" && (
                  <div className="col-span-full flex flex-wrap items-center gap-2 pb-2" role="group" aria-label={`${nameOf(r)}: ${t("reasonLabel")}`}>
                    <span className="w-full text-small text-ink-2">
                      <b className="text-ink">{nameOf(r)}</b> · {t("reasonLabel")}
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
                    className="pressable col-span-full inline-flex min-h-11 items-center gap-1 text-body font-semibold text-danger underline underline-offset-4"
                    data-testid="remove-makeup"
                  >
                    {t("removeMakeup")}: {nameOf(r)}
                  </button>
                )}
              </li>
            ))}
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
              <UserPlus className="size-5" aria-hidden />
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
                {otherN === rows.length ? t("markAll", { n: otherN }) : otherN > 0 ? t("markOther", { n: otherN }) : t("save")}
              </button>
            )}
            {c.unmarked + c.absent === 0 && (
              <Link href="/host/today" prefetch={false} className={cn(BAR_BTN, BAR_SECONDARY)} data-slot="button" data-testid="att-done">
                {t("back")}
              </Link>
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
    </>
  );
}
