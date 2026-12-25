"use client";

import { CalendarRange, Clock, MessageCircle, RotateCw, UserX } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { track } from "@/lib/adapters/analytics/track";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import {
  canCancel,
  classOverToday,
  expectedOn,
  monthSummary,
  noticeButtons,
  noticeText,
  parentCanReason,
  type Notice,
  type NoticeKind,
  type NoticeTemplates,
  type ParentRow,
} from "@/lib/attendance/notices";
import { addDays, indiaMinutes, REASONS, type Reason } from "@/lib/attendance/rules";
import { monthName } from "@/lib/fees/format";
import { SeeMore } from "@/components/aangan/SeeMore";
import { waLink } from "@/lib/rules/links";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { cancelNotice, sendNotice, setAbsenceReason } from "../actions";
import { AlertsSlot } from "@/components/aangan/alerts/AlertsSlot";
import { ContactButton } from "@/app/p/[code]/[[...slug]]/ContactButton";
import type { AlertsMode } from "@/components/aangan/alerts/AlertsCard";

// The leave sheet (Vaul + date fields) loads on first tap.
const LeaveSheet = dynamic(() => import("./LeaveSheet").then((m) => m.LeaveSheet), { ssr: false });

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );

type Failed = { kind: NoticeKind; from: string; to: string | null; reason: Reason | null };

export function ParentClass(p: {
  enrollment: string;
  batch: string;
  business: string;
  when: string;
  start: string;
  end: string;
  daysText: string;
  /** S6d: one-date time changes, already worded. */
  changes?: string[];
  /** S8: today's class is cancelled: no Running late / Absent today. */
  cancelledToday?: boolean;
  /** S10b: today is a one-off extra class (everyone in the batch is expected). */
  extraToday?: boolean;
  days: number[];
  joinedOn: string;
  host: string | null;
  parent: string | null;
  child: string | null;
  pageCode: string | null;
  today: string;
  nowMin: number;
  notices: Notice[];
  rows: ParentRow[];
  locale: Locale;
  /** S7: this month's fee (and any unpaid one), rendered on the server. */
  fees?: ReactNode;
  /** S8: phone alerts on this deployment (the card loads only after the first notice is sent). */
  alerts?: { mode: AlertsMode; publicKey: string | null };
  /** S9c C-1: the page's last item ("Remove us from this class", behind a confirm). */
  footer?: ReactNode;
}) {
  const t = useTranslations("parentClass");
  const ta = useTranslations("attendance");
  const tp = useTranslations("pub");
  const slow = useSlowWords();
  const [notices, setNotices] = useState<Notice[]>(p.notices);
  const [askAlerts, setAskAlerts] = useState(false);
  const [rows, setRows] = useState<ParentRow[]>(p.rows);
  const [nowMin, setNowMin] = useState(p.nowMin);
  const [busy, setBusy] = useState<NoticeKind | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  // The host's number arrives with a send made on this screen (never in the page); per notice id.
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [leave, setLeave] = useState<boolean | null>(null);

  // The buttons follow the clock (Running late opens 2 h before; both close when the class ends).
  useEffect(() => {
    const id = window.setInterval(() => setNowMin(indiaMinutes()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Back to the app (from WhatsApp, another tab, a phone kept in a pocket): fetch this screen again, so a changed
  // class time, a host's mark or "Seen ✓" shows without a manual reload. Fresh data replaces what's on screen.
  const router = useRouter();
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible") return;
      setNowMin(indiaMinutes());
      router.refresh();
    };
    const shown = (e: PageTransitionEvent) => e.persisted && back(); // restored from the back/forward cache
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", shown);
    };
  }, [router]);
  // A refresh brings new props: take them (React's "adjust state while rendering" pattern, no extra effect pass).
  const [seenProps, setSeenProps] = useState({ notices: p.notices, rows: p.rows });
  if (seenProps.notices !== p.notices || seenProps.rows !== p.rows) {
    setSeenProps({ notices: p.notices, rows: p.rows });
    setNotices(p.notices);
    setRows(p.rows);
  }

  type HostKey = "sentTo" | "tellHost" | "alsoWa" | "reasonByHost";
  const hostWord = (k: HostKey, kNo: `${HostKey}NoName`) => (p.host ? t(k, { host: p.host }) : t(kNo));
  const times = { start: p.start, end: p.end };
  const expectedToday = !p.cancelledToday && (expectedOn(p.days, p.joinedOn, p.today) || (p.extraToday === true && p.joinedOn <= p.today));
  const open = noticeButtons(times, expectedToday, nowMin);
  const over = classOverToday(times, expectedToday, nowMin);
  const has = (k: NoticeKind) => notices.some((n) => n.kind === k && n.from === p.today);
  const kindText = (n: Notice) =>
    n.kind === "late"
      ? t("kindLate")
      : n.kind === "absent"
        ? t("kindAbsent")
        : n.from === n.to
          ? t("kindLeaveOne", { date: dayMonth(n.from, p.locale) })
          : t("kindLeave", { from: dayMonth(n.from, p.locale), to: dayMonth(n.to, p.locale) });

  const waFor = (n: Notice) => {
    const phone = phones[n.id];
    if (!phone) return null;
    const tpl: NoticeTemplates = {
      greetName: t.raw("wa.greetName") as string,
      greet: t.raw("wa.greet") as string,
      late: t.raw("wa.late") as string,
      absent: t.raw("wa.absent") as string,
      leave: t.raw("wa.leave") as string,
      yourChild: t.raw("wa.yourChild") as string,
      sign: t.raw("wa.sign") as string,
    };
    const text = noticeText(tpl, n.kind, {
      host: p.host,
      child: p.child,
      batch: p.batch,
      parent: p.parent,
      fromText: dayMonth(n.from, p.locale),
      toText: dayMonth(n.to, p.locale),
    });
    try {
      return waLink(phone, text);
    } catch {
      return null;
    }
  };

  const put = (n: Notice) => setNotices((cur) => [...cur.filter((x) => !(x.kind === n.kind && x.from === n.from) && x.id !== n.id), n].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)));
  const drop = (id: string) => setNotices((cur) => cur.filter((x) => x.id !== id));

  /** Send (or re-send with a reason). Never shows "Sent" unless the database said so. */
  const send = async (f: Failed, opts: { quiet?: boolean } = {}): Promise<Notice | null> => {
    setBusy(f.kind);
    setFailed(null);
    const wantPhone = p.pageCode && !opts.quiet ? p.pageCode : null;
    const r = await slowGuard(sendNotice(p.enrollment, f.kind, f.from, f.to, f.reason, wantPhone), slow).catch(() => ({ ok: false as const }));
    setBusy(null);
    if (!r.ok) {
      setFailed(f);
      return null;
    }
    put(r.notice);
    if (r.phone) setPhones((cur) => ({ ...cur, [r.notice.id]: r.phone as string }));
    if (!opts.quiet) {
      track("notice_sent", { kind: f.kind });
      setAskAlerts(true);
      const id = r.notice.id;
      void notify(hostWord("sentTo", "sentToNoName"), {
        duration: 5000,
        action: { label: t("undo"), onClick: () => void cancel(id, false) },
      });
    }
    return r.notice;
  };

  const cancel = async (id: string, offerUndo: boolean) => {
    const n = notices.find((x) => x.id === id);
    if (!(await slowGuard(cancelNotice(id), slow).catch(() => false))) return void notify(t("failed"));
    drop(id);
    void notify(offerUndo ? t("cancelled") : t("undone"), {
      duration: offerUndo ? 5000 : 2000,
      ...(offerUndo && n
        ? {
            action: {
              label: t("undo"),
              onClick: () => void send({ kind: n.kind, from: n.from < p.today ? p.today : n.from, to: n.kind === "leave" ? n.to : null, reason: n.reason }, { quiet: true }),
            },
          }
        : {}),
    });
  };

  const setNoticeReason = (n: Notice, k: Reason) =>
    void send({ kind: n.kind, from: n.from, to: n.kind === "leave" ? n.to : null, reason: n.reason === k ? null : k }, { quiet: true }).then(
      (x) => x && notify(t(x.reason ? "reasonSaved" : "reasonCleared"), { duration: 2000 }),
    );

  const setRowReason = async (r: ParentRow, k: Reason) => {
    if (!r.id) return;
    const next = r.reason === k ? null : k;
    if (!(await setAbsenceReason(r.id, next).catch(() => false))) return void notify(t("failed"));
    setRows((cur) => cur.map((x) => (x.id === r.id ? { ...x, reason: next, reason_by: next ? "parent" : null } : x)));
    void notify(t(next ? "reasonSaved" : "reasonCleared"), { duration: 2000 });
  };

  // One day in the 90-day list (S10d: rendered inside its month group).
  const historyRow = (r: ParentRow) => {
    const word =
      r.status === "present"
        ? t("present")
        : r.status === "absent"
          ? t("absent")
          : r.leave
            ? t("onLeave")
            : t("notMarked");
    const canReason = parentCanReason(r, p.today);
    const day = r.label ?? dayDate(r.date, p.locale);
    return (
      <li key={r.slot ?? r.date} className="px-4 py-3" data-testid="history-row" data-date={r.date} data-status={r.status ?? (r.leave ? "leave" : "none")}>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-body text-ink">{day}</span>
          {r.makeup && <span className="rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="history-makeup">{t("makeup")}</span>}
          <span
            className={cn(
              "shrink-0 rounded-chip px-2 py-0.5 text-small font-semibold",
              r.status === "present" ? "bg-success-tint text-success-ink" : r.status === "absent" ? "bg-danger-tint text-danger" : "bg-chip-neutral text-ink-3",
            )}
            data-testid="history-word"
          >
            {word}
            {r.status === "absent" && r.reason && !canReason ? ` · ${ta(`reasons.${r.reason}`)}` : ""}
          </span>
        </div>
        {r.status === "absent" && r.reason && r.reason_by === "host" && (
          <p className="mt-1 text-small text-ink-3" data-testid="reason-by-host">{hostWord("reasonByHost", "reasonByHostNoName")}</p>
        )}
        {canReason && (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`${day}: ${t("reasonLabel")}`}>
            {REASONS.map((k) => (
              <button key={k} type="button" aria-pressed={r.reason === k} onClick={() => void setRowReason(r, k)} className={chip(r.reason === k)} data-testid={`row-reason-${k}`}>
                {ta(`reasons.${k}`)}
              </button>
            ))}
          </div>
        )}
      </li>
    );
  };

  const m = monthSummary(rows, p.today);
  const monthMain = m.marked ? t("month", { present: m.present, marked: m.marked }) : t("monthNone");
  const monthRest = [m.makeups ? t("monthMakeups", { n: m.makeups }) : null, m.unmarked ? t("monthUnmarked", { n: m.unmarked }) : null].filter(Boolean).join(" · ");

  const big = "justify-start";
  return (
    <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-32">
      <header className="rounded-card bg-surface p-4 shadow-card">
        <h1 className="break-words font-display text-h2 text-ink" data-testid="class-name">{p.batch}</h1>
        <p className="mt-0.5 break-words text-small text-ink-2">{p.host ? `${p.business} · ${p.host}` : p.business}</p>
        {p.child && <p className="mt-1 text-body text-ink" data-testid="class-child">{t("child", { name: p.child })}</p>}
        <p className="mt-1 text-body text-ink-2" data-testid="class-days">
          {t("days", { days: p.daysText })}{p.when ? ` · ${p.when}` : ""}
        </p>
        {(p.changes ?? []).map((c) => (
          <p key={c} className="mt-1 rounded-chip bg-wait px-2 py-1 text-small text-warn-ink" data-testid="class-time-change">{c}</p>
        ))}
      </header>

      <section className="space-y-2" aria-labelledby="tell-host">
        <h2 id="tell-host" className="font-display text-h2 text-ink">{hostWord("tellHost", "tellHostNoName")}</h2>
        {open.late && !has("late") && (
          <Button type="button" variant="secondary" className={big} disabled={busy !== null} aria-busy={busy === "late"} onClick={() => void send({ kind: "late", from: p.today, to: null, reason: null })} data-testid="btn-late">
            <Clock aria-hidden />
            {t("btnLate")}
          </Button>
        )}
        {open.absent && !has("absent") && (
          <Button type="button" variant="secondary" className={big} disabled={busy !== null} aria-busy={busy === "absent"} onClick={() => void send({ kind: "absent", from: p.today, to: null, reason: null })} data-testid="btn-absent">
            <UserX aria-hidden />
            {t("btnAbsent")}
          </Button>
        )}
        {over && (
          <p className="text-small text-ink-2" data-testid="class-over">
            {t("classOver")}
          </p>
        )}
        <Button type="button" variant="secondary" className={big} disabled={busy !== null} onClick={() => setLeave(true)} data-testid="btn-leave">
          <CalendarRange aria-hidden />
          {t("btnLeave")}
        </Button>
        {/* S10e Part A: message the host from the class (number fetched on tap, never in the page). */}
        {p.pageCode && <ContactButton code={p.pageCode} label={p.host ? tp("whatsapp", { name: p.host }) : tp("whatsappNoName")} quiet />}

        {failed && (
          <button
            type="button"
            onClick={() => void send(failed)}
            className="pressable inline-flex min-h-11 w-full items-center gap-2 rounded-chip bg-danger-tint px-3 text-left text-body font-semibold text-danger"
            role="alert"
            data-testid="notice-retry"
          >
            <RotateCw className="size-4 shrink-0" aria-hidden />
            {t("notSent")} · {t("retry")}
          </button>
        )}

        {notices.length > 0 && (
          <ul className="space-y-2 pt-1" data-testid="my-notices">
            {notices.map((n) => {
              const wa = waFor(n);
              return (
                <li key={n.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-notice" data-kind={n.kind}>
                  <p className="break-words text-body-strong text-ink">{kindText(n)}</p>
                  <p className="mt-0.5 text-small text-ink-2" data-testid="notice-status">
                    {hostWord("sentTo", "sentToNoName")}
                    {n.seen && (
                      <span className="ml-2 font-semibold text-success-ink" data-testid="notice-seen">
                        {t("seen")}
                      </span>
                    )}
                  </p>
                  {n.kind !== "late" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label={t("reasonLabel")}>
                      <span className="w-full text-small font-semibold text-ink-3">{t("reasonLabel")}</span>
                      {REASONS.map((k) => (
                        <button key={k} type="button" aria-pressed={n.reason === k} disabled={busy !== null} onClick={() => setNoticeReason(n, k)} className={chip(n.reason === k)} data-testid={`notice-reason-${k}`}>
                          {ta(`reasons.${k}`)}
                        </button>
                      ))}
                    </div>
                  )}
                  {wa && (
                    // A plain link: nothing refreshes or navigates before WhatsApp opens (S5 lesson).
                    <Button asChild variant="whatsapp" size="md" className="mt-3 w-full">
                      <a href={wa} target="_blank" rel="noopener noreferrer" data-testid="also-wa">
                        <MessageCircle aria-hidden />
                        {hostWord("alsoWa", "alsoWaNoName")}
                      </a>
                    </Button>
                  )}
                  {canCancel(n, times, p.today, nowMin, expectedToday) && (
                    <button
                      type="button"
                      onClick={() => void cancel(n.id, true)}
                      className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4"
                      data-testid="notice-cancel"
                    >
                      {n.kind === "leave" ? t("cancelLeave") : t("cancel")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {/* Below what was just sent: it arrives a moment later and must not push "Sick" away from under a finger. */}
        {askAlerts && p.alerts && <AlertsSlot mode={p.alerts.mode} publicKey={p.alerts.publicKey} who="parent" host={p.host} child={p.child} />}
      </section>

      {p.fees}

      <section className="space-y-2" aria-labelledby="this-month">
        <h2 id="this-month" className="font-display text-h2 text-ink">{t("monthTitle")}</h2>
        <p className="text-body text-ink" data-testid="month-summary">
          {/* V2a: value > label: the two counts in Baloo H2, same words in both languages. */}
          {monthMain.split(/(\d+)/).map((part, i) => (i % 2 ? <span key={i} className="num-value text-h2">{part}</span> : part))}
          {monthRest && <span className="text-small text-ink-3">{[" ", monthRest].join("· ")}</span>}
        </p>
        {m.makeups > 0 && <p className="text-small text-ink-2" data-testid="makeups-month">{t("makeupsMonth", { n: m.makeups })}</p>}
      </section>

      <section className="space-y-2" aria-labelledby="history">
        <h2 id="history" className="font-display text-h2 text-ink">{t("historyTitle")}</h2>
        {rows.length === 0 ? (
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-body-strong text-ink">{t("emptyTitle")}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-small text-ink-2">
              <li>{t("emptyTip1")}</li>
              <li>{t("emptyTip2")}</li>
            </ul>
          </div>
        ) : (
          // S10d 3.10: grouped by month (newest first). A month with a day in the last 14 days stays open; older ones fold.
          <div className="space-y-3" data-testid="history">
            {byMonth(rows).map(([month, list]) => {
              const items = (
                <ul className="divide-y divide-line rounded-card bg-surface shadow-card" data-testid="history-month-list">
                  {list.map(historyRow)}
                </ul>
              );
              const name = monthName(month, p.locale);
              return list.some((r) => r.date >= addDays(p.today, -14)) ? (
                <div key={month} className="space-y-1" data-testid="history-month" data-month={month}>
                  <h3 className="text-body-strong text-ink-2">{name}</h3>
                  {items}
                </div>
              ) : (
                <SeeMore key={month} label={name} testId="history-month-folded">
                  {items}
                </SeeMore>
              );
            })}
          </div>
        )}
      </section>

      {leave !== null && (
        <LeaveSheet
          open={leave}
          onOpenChange={setLeave}
          today={p.today}
          days={p.days}
          host={p.host}
          locale={p.locale}
          busy={busy === "leave"}
          onSend={async (from, to, reason) => {
            const n = await send({ kind: "leave", from, to, reason });
            if (n) setLeave(false);
            return n !== null;
          }}
        />
      )}
      {p.footer}
    </main>
  );
}

/** S10d: rows (newest first) grouped by calendar month, newest month first. */
function byMonth(rows: ParentRow[]): [string, ParentRow[]][] {
  const out: [string, ParentRow[]][] = [];
  for (const r of rows) {
    const m = r.date.slice(0, 7);
    const last = out[out.length - 1];
    if (last && last[0] === m) last[1].push(r);
    else out.push([m, [r]]);
  }
  return out;
}
