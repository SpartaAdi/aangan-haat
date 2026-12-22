"use client";

import { CalendarPlus, CalendarRange, CalendarX2, Check, Clock, Copy, MessageCircle, Pencil, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { track } from "@/lib/adapters/analytics/track";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { dayDate } from "@/lib/attendance/format";
import { addDays, type IsoDate } from "@/lib/attendance/rules";
import { AHEAD_DAYS, charsLeft, classDaysBetween, holidayProblem, MESSAGE_MAX, reach, type MessageKind, type Recipient } from "@/lib/message/compose";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { sendMessage, setHoliday, type WaRow } from "./actions";

export type FlowBatch = { id: string; name: string; days: number[]; people: Recipient[] };
type Who = "all" | "some" | "one";
const ALL = "all";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );
const card = "rounded-card bg-surface p-4 shadow-card";
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const outline = "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-4 py-2 text-body font-semibold text-brand";
const tile = "pressable flex min-h-20 flex-col items-start justify-between gap-2 rounded-card border-[1.5px] border-brand/30 bg-surface p-4 text-left text-brand shadow-card";

/**
 * S8 · Message: 1 template chip → 2 recipients + editable preview (≤ 500) → Send → 3 what happened: "Sent in the app
 * to N parents"; parents not on Aangan get one "Send on WhatsApp" link each (the number is fetched only on tap); Share
 * to WhatsApp (no number) and Copy. Class cancelled / Time changed open their own screen and come back to step 2.
 */
export function MessageFlow({
  batches,
  page,
  today,
  locale,
  start,
  linkGone,
}: {
  batches: FlowBatch[];
  page: string;
  today: IsoDate;
  locale: Locale;
  start: { kind: MessageKind; batch: string; text: string; /** S13c: only these students' parents. */ chosen?: string[] } | null;
  linkGone: boolean;
}) {
  const t = useTranslations("message");
  const router = useRouter();
  const ids = useId();
  const [step, setStep] = useState<"pick" | "holiday" | "compose" | "sent">(start?.text ? "compose" : start?.kind === "holiday" ? "holiday" : "pick");
  const [kind, setKind] = useState<MessageKind>(start?.kind ?? "custom");
  const [batch, setBatch] = useState<string>(start?.batch ?? (batches.length === 1 ? batches[0]!.id : ""));
  const [who, setWho] = useState<Who>(start?.chosen ? "some" : "all");
  const [chosen, setChosen] = useState<string[]>(start?.chosen ?? []);
  /** S13c: second classes a holiday removed. */
  const [gone, setGone] = useState(0);
  const [text, setText] = useState(start?.text ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<{ app: number; whatsapp: WaRow[] } | null>(null);
  const [tapped, setTapped] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState<IsoDate>("");
  const [to, setTo] = useState<IsoDate>("");
  const [pending, run] = useTransition();

  useEffect(() => {
    if (linkGone) void notify(t("linkGone"));
  }, [linkGone, t]);

  const current = batches.find((b) => b.id === batch);
  const people = useMemo(() => current?.people ?? [], [current]);
  const picked = batch === ALL ? batches.flatMap((b) => b.people) : who === "all" ? people : people.filter((p) => chosen.includes(p.e));
  const counts = reach(picked);
  const left = charsLeft(text);
  const nameOf = (p: Recipient) => p.child ?? t("noName", { parent: p.parent ?? "", tail: p.tail });

  if (batches.length === 0) {
    return (
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <section className={card} data-testid="msg-no-batches">
          <h1 className="font-display text-h2 text-ink">{t("noBatchesTitle")}</h1>
          <p className="mt-1 text-body text-ink-2">{t("noBatchesTip")}</p>
          <Link href="/host/batches" prefetch={false} className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
            {t("noBatchesCta")}
          </Link>
        </section>
      </main>
    );
  }

  const openFlow = (k: "cancel" | "time" | "extra") => {
    const one = batches.length === 1 ? batches[0]!.id : batch && batch !== ALL ? batch : "";
    // S10d Part B: Extra class picks the class on its own screen when none is picked here.
    if (k === "extra") return router.push(one ? `/host/today/extra?batch=${one}&more=1` : "/host/today/extra");
    if (!one) return setProblem(t("pickClassFirst"));
    // S10c: opened from Message, ← comes back to Message (the page reads "from" against an allow-list).
    router.push(`/host/batches/${one}/time?${k === "cancel" ? "cancel=1&" : ""}from=message`);
  };

  const saveHoliday = () => {
    const p = holidayProblem(from, to, today);
    if (p) return setProblem(t(`holidayProblem.${p}`));
    if (!batch) return setProblem(t("pickClassFirst"));
    run(async () => {
      const r = await setHoliday(batch === ALL ? null : batch, from, to);
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "holidayProblem.order" : "failed"));
      void notify(t("holidaySaved", { n: r.days }));
      setGone(r.slots);
      const v = { page, from: dayDate(from, locale), to: dayDate(to, locale), date: dayDate(from, locale), batch: current?.name ?? "" };
      setKind("holiday");
      setWho("all");
      setText(from === to ? t("tpl.holidayOne", v) : batch === ALL ? t("tpl.holidayAll", v) : t("tpl.holiday", v));
      setProblem(null);
      setStep("compose");
    });
  };

  const send = () => {
    if (!batch) return setProblem(t("pickClassFirst"));
    if (!text.trim() || left < 0) return setProblem(t("tooLong"));
    if (who !== "all" && picked.length === 0) return setProblem(t("pickWho"));
    run(async () => {
      const r = await sendMessage({ batch: batch === ALL ? null : batch, enrollments: batch === ALL || who === "all" ? null : chosen, kind, body: text });
      if (!r.ok) return setProblem(t(r.problem === "busy" ? "busy" : r.problem === "nobody" ? "nobody" : "failed"));
      track("message_sent", { kind, n_app: r.app, n_whatsapp: r.whatsapp.length });
      setResult({ app: r.app, whatsapp: r.whatsapp });
      setProblem(null);
      setStep("sent");
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      void notify(t("copied"));
    } catch {
      void notify(t("copyFailed"));
    }
  };

  const problemLine = problem && (
    <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card" data-testid="msg-problem">
      {problem}
    </p>
  );

  const classPicker = (allowAll: boolean) =>
    batches.length > 1 || allowAll ? (
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("whichClass")}>
        {batches.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={batch === b.id} onClick={() => (setBatch(b.id), setChosen([]))} className={chip(batch === b.id)} data-testid="msg-batch">
            <span className="break-words">{b.name}</span>
          </button>
        ))}
        {allowAll && batches.length > 1 && (
          <button type="button" role="radio" aria-checked={batch === ALL} onClick={() => (setBatch(ALL), setWho("all"))} className={chip(batch === ALL)} data-testid="msg-batch-all">
            {t("allClasses")}
          </button>
        )}
      </div>
    ) : null;

  return (
    <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
      {step === "pick" && (
        <>
          <h1 className="font-display text-h2 text-ink">{t("whatAbout")}</h1>
          {batches.length > 1 && (
            <section className="space-y-2">
              <h2 className="text-body font-semibold text-ink">{t("whichClass")}</h2>
              {classPicker(false)}
            </section>
          )}
          <div className="grid grid-cols-2 gap-3" data-testid="msg-kinds">
            <button type="button" className={tile} onClick={() => openFlow("cancel")} data-testid="msg-kind-cancel">
              <CalendarX2 className="size-7" aria-hidden />
              <span className="text-body-strong leading-tight text-ink">{t("kinds.cancel")}</span>
            </button>
            <button type="button" className={tile} onClick={() => openFlow("time")} data-testid="msg-kind-time">
              <Clock className="size-7" aria-hidden />
              <span className="text-body-strong leading-tight text-ink">{t("kinds.time")}</span>
            </button>
            <button type="button" className={tile} onClick={() => openFlow("extra")} data-testid="msg-kind-extra">
              <CalendarPlus className="size-7" aria-hidden />
              <span className="text-body-strong leading-tight text-ink">{t("kinds.extra")}</span>
            </button>
            <button type="button" className={tile} onClick={() => (setProblem(null), setStep("holiday"))} data-testid="msg-kind-holiday">
              <CalendarRange className="size-7" aria-hidden />
              <span className="text-body-strong leading-tight text-ink">{t("kinds.holiday")}</span>
            </button>
            <button type="button" className={`${tile} col-span-2`} onClick={() => (setKind("custom"), setText(""), setProblem(null), setStep("compose"))} data-testid="msg-kind-custom">
              <Pencil className="size-7" aria-hidden />
              <span className="text-body-strong leading-tight text-ink">{t("kinds.custom")}</span>
            </button>
          </div>
          {problemLine}
        </>
      )}

      {step === "holiday" && (
        <>
          <h1 className="font-display text-h2 text-ink">{t("holidayTitle")}</h1>
          <section className="space-y-2">
            <h2 className="text-body font-semibold text-ink">{t("whichClass")}</h2>
            {classPicker(true)}
          </section>
          <section className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{t("from")}</label>
              <input id={`${ids}-from`} type="date" min={today} max={addDays(today, AHEAD_DAYS)} value={from} onChange={(e) => (setFrom(e.target.value), !to || to < e.target.value ? setTo(e.target.value) : null)} className={input} data-testid="msg-from" />
            </div>
            <div>
              <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{t("to")}</label>
              <input id={`${ids}-to`} type="date" min={from || today} max={addDays(today, AHEAD_DAYS)} value={to} onChange={(e) => setTo(e.target.value)} className={input} data-testid="msg-to" />
            </div>
          </section>
          {from && to && batch && batch !== ALL && current && !holidayProblem(from, to, today) && (
            <p className="text-small text-ink-2" data-testid="msg-holiday-days">{t("holidayDays", { n: classDaysBetween(current.days, from, to).length })}</p>
          )}
          <p className="text-small text-ink-3">{t("holidayNote")}</p>
          {problemLine}
          <Button type="button" onClick={saveHoliday} disabled={pending || !from || !to || !batch} aria-busy={pending} data-testid="msg-holiday-save">
            {pending ? t("saving") : t("holidaySave")}
          </Button>
        </>
      )}

      {step === "compose" && (
        <>
          <h1 className="font-display text-h2 text-ink">{t("composeTitle")}</h1>
          {gone > 0 && kind === "holiday" && (
            <p role="status" className="rounded-card bg-warn/10 p-3 text-body text-warn-ink" data-testid="msg-holiday-slots">{t("holidaySlots", { n: gone })}</p>
          )}
          {batch !== ALL && (
            <section className="space-y-2">
              <h2 className="text-body font-semibold text-ink">{t("toWhom")}</h2>
              {classPicker(false)}
              {current && (
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("toWhom")}>
                  {(["all", "some", "one"] as const).map((w) => (
                    <button key={w} type="button" role="radio" aria-checked={who === w} onClick={() => (setWho(w), setChosen([]))} className={chip(who === w)} data-testid={`msg-who-${w}`}>
                      {t(`who.${w}`)}
                    </button>
                  ))}
                </div>
              )}
              {current && who !== "all" && (
                <ul className={cn(card, "space-y-1 p-2")} data-testid="msg-people">
                  {people.map((p) => {
                    const on = chosen.includes(p.e);
                    return (
                      <li key={p.e}>
                        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-chip px-2">
                          <input
                            type={who === "one" ? "radio" : "checkbox"}
                            name={`${ids}-who`}
                            checked={on}
                            onChange={() => setChosen(who === "one" ? [p.e] : on ? chosen.filter((x) => x !== p.e) : [...chosen, p.e])}
                            className="size-5 accent-brand"
                            data-testid="msg-person"
                          />
                          <span className="min-w-0 flex-1 break-words text-body text-ink">{nameOf(p)}</span>
                          <span className="shrink-0 text-small text-ink-3">{p.app ? t("onApp") : t("onWhatsApp")}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
          {batch === ALL && <p className="text-body text-ink-2" data-testid="msg-all-classes">{t("toAllClasses")}</p>}
          <section>
            <label htmlFor={`${ids}-text`} className="mb-1 block text-body font-semibold text-ink">{t("preview")}</label>
            <textarea
              id={`${ids}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              maxLength={MESSAGE_MAX + 50}
              placeholder={t("placeholder")}
              className={cn(input, "min-h-36 py-3 leading-relaxed")}
              data-testid="msg-text"
            />
            <p className={cn("mt-1 text-right text-small", left < 0 ? "font-semibold text-danger" : "text-ink-3")} data-testid="msg-left">
              {t("charsLeft", { n: Math.max(left, 0), max: MESSAGE_MAX })}
            </p>
          </section>
          {batch && picked.length > 0 && (
            <p className="text-small text-ink-2" data-testid="msg-reach">
              {t("reach", { app: counts.app, whatsapp: counts.whatsapp })}
            </p>
          )}
          {problemLine}
          <Button type="button" onClick={send} disabled={pending || !text.trim() || left < 0 || !batch} aria-busy={pending} data-testid="msg-send">
            <Send aria-hidden />
            {pending ? t("sending") : t("send")}
          </Button>
        </>
      )}

      {step === "sent" && result && (
        <>
          {result.app > 0 && (
            <section className={cn(card, "flex items-start gap-3")} data-testid="msg-sent-app">
              <Check className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />
              <p className="text-body-strong text-ink">{t("sentApp", { n: result.app })}</p>
            </section>
          )}
          {result.whatsapp.length > 0 && (
            <section className={cn(card, "space-y-2")} data-testid="msg-wa">
              <h2 className="text-body-strong text-ink">{t("notOnApp", { n: result.whatsapp.length })}</h2>
              <p className="text-small text-ink-2">{t("notOnAppTip")}</p>
              <ul className="space-y-2">
                {result.whatsapp.map((w) => {
                  const done = tapped.has(w.e);
                  return (
                    <li key={w.e} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-chip bg-bg p-2" data-testid="msg-wa-row" data-tapped={done ? "1" : "0"}>
                      <span className="min-w-[9rem] flex-1 break-words text-body text-ink">
                        {w.parent ? t("waWho", { parent: w.parent, child: w.child ?? "" }) : nameOf({ ...w, app: false })}
                      </span>
                      <a
                        href={w.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setTapped((s) => new Set(s).add(w.e))}
                        className={cn(
                          "pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-card px-3 text-body font-semibold",
                          done ? "bg-success/10 text-success-ink" : "bg-whatsapp text-white",
                        )}
                        data-testid="msg-wa-send"
                      >
                        {done ? <Check className="size-4" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
                        {done ? t("waDone") : t("waSend")}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <a href={whatsappMessaging.whatsappLink(text.trim())} target="_blank" rel="noopener noreferrer" className={outline} data-testid="msg-share">
            <MessageCircle className="size-5" aria-hidden />
            {t("share")}
          </a>
          <button type="button" onClick={() => void copy()} className={outline} data-testid="msg-copy">
            <Copy className="size-4" aria-hidden />
            {t("copy")}
          </button>
          <Link href="/host/today" prefetch={false} className="pressable inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4" data-testid="msg-done">
            {t("done")}
          </Link>
        </>
      )}
    </main>
  );
}
