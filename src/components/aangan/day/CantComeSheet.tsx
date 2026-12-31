"use client";

import { CalendarRange, Check, ChevronRight, Clock, MessageCircle, RotateCw, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { DateField } from "@/components/aangan/DateField";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/adapters/analytics/track";
import { dayMonth } from "@/lib/attendance/format";
import { classOverToday, leaveCovers, leaveMaxTo, leaveValid, noticeButtons, noticeText, type Notice, type NoticeKind, type NoticeTemplates } from "@/lib/attendance/notices";
import { indiaMinutes, indiaToday, type Reason } from "@/lib/attendance/rules";
import { waLink } from "@/lib/rules/links";
import { useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";
import { takeBack, tell } from "./notes";
import { Reasons } from "./Reasons";
import type { Ask } from "./types";

type Note = { kind: NoticeKind; from: string; to: string | null; reason: Reason | null };

/**
 * R3b · "Can't come?": Running late · Absent today · On leave, in one sheet. What the host gets is what it was before
 * (S6b): the same note, one phone alert per note. Only what is still true is offered: late from 2 hours before the start,
 * late and absent until the class ends, never on a cancelled day. It says "Sent" only when the database said so.
 */
export function CantComeSheet({ open, onOpenChange, onTold, ...p }: Ask & { open: boolean; onOpenChange: (o: boolean) => void; onTold: () => void }) {
  const t = useTranslations("parentClass");
  const td = useTranslations("day");
  const slow = useSlowWords();
  const router = useRouter();
  const [step, setStep] = useState<"ask" | "leave">("ask");
  const [sent, setSent] = useState<{ note: Notice; phone: string | null } | null>(null);
  const [busy, setBusy] = useState<NoticeKind | null>(null);
  const [failed, setFailed] = useState<Note | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [now, setNow] = useState(indiaMinutes);
  // Two quick taps reach this before the buttons are drawn as switched off.
  const sending = useRef(false);

  // The three answers follow the clock. A sheet left open overnight belongs to yesterday: show today's screen instead.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (indiaToday() !== p.today) {
        onOpenChange(false);
        router.refresh();
      } else setNow(indiaMinutes());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [p.today, onOpenChange, router]);

  const times = { start: p.start, end: p.end };
  const can = noticeButtons(times, p.expected, now);
  const has = (k: NoticeKind) => p.notices.some((n) => n.kind === k && n.from === p.today);
  const over = classOverToday(times, p.expected, now) && !p.later;

  const send = async (n: Note) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(n.kind);
    setFailed(null);
    const r = await tell(p.enrollment, n, p.code, slow);
    sending.current = false;
    setBusy(null);
    if (!r.ok) {
      setFailed(n);
      onOpenChange(true); // Closed meanwhile: it comes back and says so.
      return;
    }
    track("notice_sent", { kind: n.kind });
    setSent({ note: r.notice, phone: r.phone });
    onTold();
    router.refresh();
  };

  const pick = async (reason: Reason | null) => {
    if (!sent || sending.current) return;
    sending.current = true;
    const before = sent;
    setSent({ ...sent, note: { ...sent.note, reason } });
    setWhy(null);
    const r = await tell(p.enrollment, { ...before.note, reason }, null, slow);
    sending.current = false;
    if (r.ok) {
      setSent({ ...before, note: r.notice });
      setWhy(t(r.notice.reason ? "reasonSaved" : "reasonCleared"));
      router.refresh(); // the card behind says why, too
    } else {
      setSent(before);
      void notify(t("failed"));
    }
  };

  const undo = async () => {
    if (!sent || sending.current) return;
    sending.current = true;
    setBusy(sent.note.kind);
    const ok = await takeBack(p.enrollment, sent.note, p.today, { failed: t("failed"), cancelled: t("cancelled"), undo: t("undo"), slow }, () => router.refresh());
    sending.current = false;
    setBusy(null);
    if (ok) onOpenChange(false);
  };

  const day = (d: string) => dayMonth(d, p.locale);
  const retry = failed && (
    <button
      type="button"
      onClick={() => void send(failed)}
      className="pressable flex min-h-12 w-full items-center gap-2 rounded-card bg-danger-tint px-4 text-left text-body font-semibold text-danger"
      role="alert"
      data-testid="notice-retry"
    >
      <RotateCw className="size-5 shrink-0" aria-hidden />
      {t("notSent")} · {t("retry")}
    </button>
  );

  if (sent) {
    const n = sent.note;
    let wa: string | null = null;
    if (sent.phone) {
      const w = (k: string) => t.raw(`wa.${k}` as never) as string;
      const tpl: NoticeTemplates = { greetName: w("greetName"), greet: w("greet"), late: w("late"), absent: w("absent"), leave: w("leave"), yourChild: w("yourChild"), sign: w("sign") };
      try {
        wa = waLink(sent.phone, noticeText(tpl, n.kind, { host: p.host, child: p.child, batch: p.batch, parent: p.parent, fromText: day(n.from), toText: day(n.to) }));
      } catch {
        // A number WhatsApp can't open: the note itself is sent.
      }
    }
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title={n.kind === "late" ? t("kindLate") : n.kind === "absent" ? t("kindAbsent") : n.from === n.to ? t("kindLeaveOne", { date: day(n.from) }) : t("kindLeave", { from: day(n.from), to: day(n.to) })}
        footer={
          <div className="pb-3">
            <Button variant="tint" onClick={() => onOpenChange(false)} data-testid="note-done">
              {td("done")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2" data-testid="note-sent" data-kind={n.kind}>
          <p className="flex items-start gap-2 text-body-strong text-success-ink" role="status">
            <Check className="tick-in mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />
            <span className="min-w-0 break-words" data-testid="notice-status">{p.host ? t("sentTo", { host: p.host }) : t("sentToNoName")}</span>
          </p>
          {n.kind !== "late" && (
            <div className="space-y-2">
              <p className="flex flex-wrap items-baseline gap-x-2 text-body font-semibold text-ink-2">
                {t("reasonLabel")}
                <span className="text-small text-success-ink" aria-live="polite">{why}</span>
              </p>
              <Reasons value={n.reason} onPick={(r) => void pick(r)} testId="notice-reason" label={t("reasonLabel")} />
            </div>
          )}
          {wa && (
            // A plain link: nothing refreshes or navigates before WhatsApp opens (S5 lesson).
            <Button asChild variant="whatsapp">
              <a href={wa} target="_blank" rel="noopener noreferrer" data-testid="also-wa">
                <MessageCircle aria-hidden />
                <span className="min-w-0 break-words">{p.host ? t("alsoWa", { host: p.host }) : t("alsoWaNoName")}</span>
              </a>
            </Button>
          )}
          <button type="button" disabled={busy !== null} onClick={() => void undo()} className="pressable min-h-11 text-left text-body font-semibold text-danger underline underline-offset-4 disabled:opacity-60" data-testid="notice-cancel">
            {n.kind === "leave" ? t("cancelLeave") : t("cancel")}
          </button>
        </div>
      </BottomSheet>
    );
  }

  if (step === "leave") return <Leave p={p} open={open} onOpenChange={onOpenChange} busy={busy !== null} retry={retry} onSend={(n) => void send(n)} />;

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={p.title}>
      <div className="pb-safe space-y-2.5" data-testid="cant-come-sheet">
        {can.late && !has("late") && <Row kind="late" icon={<Clock />} text={t("btnLate")} busy={busy} onPick={() => void send({ kind: "late", from: p.today, to: null, reason: null })} />}
        {can.absent && !has("absent") && <Row kind="absent" icon={<UserX />} text={t("btnAbsent")} busy={busy} onPick={() => void send({ kind: "absent", from: p.today, to: null, reason: null })} />}
        {over && <p className="pb-1 text-body text-ink-2" data-testid="class-over">{t("classOver")}</p>}
        <Row kind="leave" icon={<CalendarRange />} text={t("btnLeave")} sub={td("leaveSub")} busy={busy} onPick={() => setStep("leave")} />
        {retry}
      </div>
    </BottomSheet>
  );
}

/** One of the three answers. */
function Row({ kind, icon, text, sub, busy, onPick }: { kind: NoticeKind; icon: ReactNode; text: string; sub?: string; busy: NoticeKind | null; onPick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy !== null}
      aria-busy={busy === kind}
      onClick={onPick}
      className="pressable flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-4 py-3 text-left shadow-card disabled:opacity-60"
      data-testid={`btn-${kind}`}
    >
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body-strong text-ink">{text}</span>
        {sub && <span className="block break-words text-small text-ink-2">{sub}</span>}
      </span>
      {sub && <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
    </button>
  );
}

/** From and To (today … 60 days), how many of the child's own classes that covers, and why. */
function Leave({ p, open, onOpenChange, busy, retry, onSend }: { p: Ask; open: boolean; onOpenChange: (o: boolean) => void; busy: boolean; retry: ReactNode; onSend: (n: Note) => void }) {
  const t = useTranslations("parentClass");
  // null = today, also when the day changes while the sheet stands open (R5b).
  const [pickedFrom, setFrom] = useState<string | null>(null);
  const [pickedTo, setTo] = useState<string | null>(null);
  const [from, to] = [pickedFrom ?? p.today, pickedTo ?? p.today];
  const [reason, setReason] = useState<Reason | null>(null);
  const ok = leaveValid(from, to, p.today);
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("leaveTitle")}
      description={p.host ? t("leaveBody", { host: p.host }) : t("leaveBodyNoName")}
      footer={
        <div className="space-y-2 pb-3">
          {retry}
          <Button onClick={() => onSend({ kind: "leave", from, to, reason })} disabled={!ok || busy} aria-busy={busy} data-testid="leave-send">
            {p.host ? t("leaveSend", { host: p.host }) : t("leaveSendNoName")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        {/* Side by side where "Sun, 27 Dec" fits whole; under each other on a small phone with bigger text. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5em,1fr))] gap-3 text-body">
          <DateField
            label={t("from")}
            labelClassName="block text-small font-semibold text-ink-2"
            value={from}
            min={p.today}
            required
            onValue={(v) => {
              if (!v) return;
              setFrom(v);
              if (to < v || to > leaveMaxTo(v)) setTo(v);
            }}
            data-testid="leave-from"
          />
          <DateField label={t("to")} labelClassName="block text-small font-semibold text-ink-2" value={to} min={from} max={leaveMaxTo(from)} required onValue={(v) => v && setTo(v)} data-testid="leave-to" />
        </div>
        <p className="text-small text-ink-2">{t("leaveMax")}</p>
        {ok ? (
          <p className="text-body-strong text-ink" aria-live="polite" data-testid="leave-covers">
            {t("covers", { n: leaveCovers(p.days, from, to) })}
          </p>
        ) : (
          <p className="text-body font-semibold text-warn-ink" role="alert">
            {t("leaveBad")}
          </p>
        )}
        <div className="space-y-2">
          <p className="text-body font-semibold text-ink-2">{t("reasonLabel")}</p>
          <Reasons value={reason} onPick={setReason} testId="leave-reason" label={t("reasonLabel")} />
        </div>
      </div>
    </BottomSheet>
  );
}
