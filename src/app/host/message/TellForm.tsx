"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { track } from "@/lib/adapters/analytics/track";
import { dayDate } from "@/lib/attendance/format";
import { reach, type Recipient } from "@/lib/message/compose";
import { onTap } from "@/lib/on-tap";
import { tell, type Tell, type TellProblem } from "./tell";

const SendItYourself = onTap(() => import("./later").then((m) => m.SendItYourself));
/** The look of <Button>, written out: its parts would cost these screens 2.5 KB. */
const main = "pressable inline-flex min-h-13 w-full items-center justify-center rounded-card px-5 py-3 text-center text-body leading-tight font-bold select-none";
const lead = `${main} bg-brand text-white hover:bg-brand-press active:bg-brand-press disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-2`;

/** Where each problem's sentence stands. */
const SAY: Record<TellProblem, string> = {
  text: "tell.problem.text", long: "message.tooLong", who: "message.pickWho", nobody: "message.nobody", busy: "message.busy", failed: "message.failed", gone: "tell.problem.gone",
  order: "message.holidayProblem.order", past: "message.holidayProblem.past", longHoliday: "message.holidayProblem.long", far: "message.holidayProblem.far",
  range: "classTime.problem.range", notClassDay: "classTime.problem.notClassDay", marked: "classTime.problem.marked", times: "classTime.problem.times", pickTime: "tell.problem.pickTime", pickDay: "tell.problem.pickDay", same: "tell.problem.same", noDay: "tell.problem.pickDay",
  taken: "extraClass.problem.taken", overlap: "extraClass.problem.overlap", full: "extraClass.problem.full", pick: "extraClass.problem.pick",
};

/** The answer to a tap on the one button, and the tap itself. Held by the screen, so its boxes can start with what was typed. */
export function useTell() {
  const router = useRouter();
  const [posted, post] = useActionState<Tell, FormData>(tell, null);
  const [answer, setAnswer] = useState<Tell>(null);
  const [pending, run] = useTransition();
  const going = useRef(false);

  const submit = (e: FormEvent<HTMLFormElement>, check?: (form: FormData) => TellProblem | null) => {
    e.preventDefault();
    if (going.current) return;
    const form = new FormData(e.currentTarget);
    const seen = check?.(form);
    if (seen) return setAnswer({ problem: seen });
    going.current = true;
    form.set("js", "1");
    setAnswer(null);
    run(async () => {
      const r = await tell(null, form).catch((): Tell => ({ problem: "failed" }));
      if (r && "go" in r) {
        track("message_sent", { kind: r.kind, n_app: r.app, n_whatsapp: r.whatsapp });
        // Not "replace": Back brings her to this screen, and the same words then find the message that went out.
        return run(() => router.push(r.go));
      }
      going.current = false;
      run(() => setAnswer(r));
    });
  };
  const now = answer ?? posted;
  return { post, submit, pending, now, kept: posted && "problem" in posted ? posted.kept : undefined };
}

/**
 * R2b (part 2) · the form of Message, Change time and Extra class: what is on it, then one button that says what it does
 * and how many parents it tells. An error or no signal keeps every word and every choice: the boxes are never emptied.
 * Before this code has loaded it is a plain form, and works.
 */
export function TellForm({ state, nonce, page, say, to, locale, verb, none, add, check, children, testId = "tell-form", short }: {
  state: ReturnType<typeof useTell>;
  nonce: string;
  page: string;
  /** What the one button does; left out where a chip of the form says it. */
  say?: string;
  /** The parents the button counts. */
  to: Recipient[];
  locale: Locale;
  verb: "own" | "no" | "hol" | "save" | "on" | "off" | "offSome";
  /** The line under the button when it counts nobody. */
  none?: string;
  /** Nobody in this batch yet, and there is only a message to send: where to add students. */
  add?: string;
  /** What can be seen without asking the server. */
  check?: (form: FormData) => TellProblem | null;
  children: ReactNode;
  testId?: string;
  /** A short screen: the button stands under the words, not on a bar at the bottom edge. */
  short?: boolean;
}) {
  // F3: the phone gets only the word groups a screen's parts name (scripts/words/scan.mjs), so each group is named here.
  const tTell = useTranslations("tell");
  const tMessage = useTranslations("message");
  const tClassTime = useTranslations("classTime");
  const tExtraClass = useTranslations("extraClass");
  /** One sentence by its full name ("tell.btn.no"), from the four groups above. */
  const t = (key: string, values?: Record<string, string | number>): string => {
    const dot = key.indexOf(".");
    const groups: Record<string, (key: never, values?: never) => string> = { tell: tTell, message: tMessage, classTime: tClassTime, extraClass: tExtraClass };
    const group = groups[key.slice(0, dot)];
    if (!group) throw new Error(`TellForm has no word group for "${key}"`);
    return group(key.slice(dot + 1) as never, values as never);
  };
  const { pending, now } = state;
  const { app, whatsapp } = reach(to);
  const n = app + whatsapp;

  if (now && "saved" in now)
    return (
      <section className="space-y-4" role="status" data-testid="tell-saved" data-why={now.why}>
        <p className="rounded-card bg-wait p-4 text-body font-semibold text-warn-ink">{t(`tell.saved.${now.why}`)}</p>
        {now.trials > 0 && <p className="text-body break-words text-ink-2" data-testid="msg-trials">{t(now.saved === "hol" ? "message.trialNoteHoliday" : "message.trialNote", { n: now.trials })}</p>}
        {now.why === "busy" && <SendItYourself text={now.text} />}
        <Link href="/host/today" prefetch={false} className={now.why === "busy" ? `${main} border-[1.5px] border-line bg-surface text-ink` : lead} data-testid="msg-done">
          {t("message.done")}
        </Link>
      </section>
    );

  const problem = now && "problem" in now ? now : null;
  return (
    <form noValidate action={state.post} onSubmit={(e) => state.submit(e, check)} aria-busy={pending} className="space-y-5" data-testid={testId}>
      <input type="hidden" name="nonce" value={nonce} />
      <input type="hidden" name="page" value={page} />
      {say && <input type="hidden" name="say" value={say} />}
      {children}
      <div className={short ? "" : "above-host-nav sticky z-20 -mx-4 border-t border-line bg-surface px-4 pt-3"}>
        <div className="pb-2">
          {problem && !pending && (
            <p role="alert" className="mb-2 rounded-chip bg-danger-tint px-3 py-2 text-body font-semibold break-words text-danger" data-testid="msg-problem">
              {t((problem.problem === "failed" && verb !== "own" ? "classTime.problem.failed" : SAY[problem.problem]) as never, { date: problem.date ? dayDate(problem.date, locale) : "" } as never)}
            </p>
          )}
          {add && !n ? (
            <Link href={add} prefetch={false} className={lead} data-testid="msg-add">{t("tell.addStudents")}</Link>
          ) : (
            <button type="submit" disabled={pending} className={lead} data-testid="msg-send">
              {pending ? t(verb === "own" ? "message.sending" : "message.saving") : n || verb === "offSome" ? t(`tell.btn.${verb}`, { n }) : t(`tell.btn0.${verb}`)}
            </button>
          )}
          <p className="mt-1.5 min-h-6 text-center text-small break-words text-ink-2" data-testid="msg-reach">
            {n ? t("message.reach", { app, whatsapp }).replace(/^ · /, "") : (none ?? t("tell.nobody"))}
          </p>
        </div>
      </div>
    </form>
  );
}
