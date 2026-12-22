"use client";

import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CopyShare } from "@/app/host/food/CopyShare";
import { copyLater } from "@/lib/copy-later";
import { BADGES, before, type Badge, type Level, type LevelStudent, type Was } from "@/lib/levels/rules";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { makeInvite } from "../../actions";
import { setBadge, setLevel, undoMark } from "./actions";

type Shown = { level: string | null; badges: Badge[] };
const act = "pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-card border-[1.5px] border-brand px-4 py-2 text-body font-semibold disabled:opacity-45";
const line = "pressable flex min-h-12 w-full items-center gap-3 rounded-chip border-[1.5px] px-3 py-2 text-left text-body disabled:opacity-60";

/**
 * S13b · Tap a student, tap a level: saved, with Undo. By name, never by level, and nothing here compares students.
 * Without the parent's yes there is only the message that asks for it ("waiting" is the same for "no" and "not yet").
 */
export function LevelMarks({ batch, className, me, links, levels, students, locale }: { batch: string; className: string; me: string; links: string; levels: Level[]; students: LevelStudent[]; locale: "en" | "hi" }) {
  const t = useTranslations("levels");
  const tp = useTranslations("myProgress");
  const tr = useTranslations("roster");
  const tc = useTranslations("common");
  const th = useTranslations("hostWaitlist");
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [over, setOver] = useState<Record<string, Shown>>({});
  // Fresh rows from the server win over what was tapped here (the parent may have stopped and said yes again).
  const [seen, setSeen] = useState(students);
  if (seen !== students) {
    setSeen(students);
    setOver({});
  }
  const [told, setTold] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Back from WhatsApp: the parent may have said yes meanwhile.
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);

  const nameOf = (s: LevelStudent) => s.child ?? s.parent ?? tr("nameMissing");
  const put = (id: string, v: Shown) => setOver((o) => ({ ...o, [id]: v }));

  const run = (s: LevelStudent, now: Shown, next: Shown, call: () => Promise<{ ok: true; was: Was } | { ok: false; stale: boolean }>, said: string, tell: boolean) => {
    put(s.id, next);
    start(async () => {
      const r = await call();
      if (!r.ok) {
        put(s.id, now);
        if (r.stale) router.refresh();
        return void notify(r.stale ? t("stopped") : t("problem.failed"));
      }
      put(s.id, next); // again: a refresh may have landed in between
      if (tell) setTold(next.level ? s.id : null);
      void notify(said, {
        duration: 5000,
        action: {
          label: tc("undo"),
          onClick: () =>
            start(async () => {
              const ok = (await undoMark(s.id, r.was)).ok;
              if (ok) {
                put(s.id, before(r.was, levels));
                setTold(null);
              } else router.refresh();
              void notify(ok ? t("undone") : t("stopped"));
            }),
        },
      });
    });
  };

  const inviteWords = (p: string | null) => tr(`inviteProblem.${p === "paused" || p === "busy" || p === "confirmed" ? p : "failed"}`);
  const invite = (s: LevelStudent) =>
    start(async () => {
      const r = await makeInvite(batch, s.student, locale);
      if (!r.ok) return void notify(inviteWords(r.problem));
      // After an await iPhone blocks window.open: go there in this tab, as on the student's own sheet.
      window.location.assign(r.whatsapp);
    });
  const copyInvite = (s: LevelStudent) =>
    start(async () => {
      let problem: string | null = null;
      const ok = await copyLater(async () => {
        const r = await makeInvite(batch, s.student, locale);
        if (!r.ok) problem = r.problem;
        return r.ok ? r.text : null;
      });
      void notify(ok ? tr("copied") : inviteWords(problem));
    });

  return (
    <ul className="space-y-2" data-testid="levels-students">
      {students.map((s) => {
        const now = over[s.id] ?? { level: s.level, badges: s.badges };
        const isOpen = open === s.id;
        const name = nameOf(s);
        const lv = levels.find((l) => l.id === now.level);
        const hello = s.parent ? th("hello", { parent: s.parent }) : th("helloNoName");
        const link = `${links}${s.id}`;
        const status = {
          ok: lv?.name ?? t("none"),
          waiting: s.adult ? t("waitingSelf") : t("waiting"),
          invite: s.adult ? t("notLinkedSelf") : t("notLinked"),
          own: t("ownChild"),
        }[s.link];
        const phone = s.phone ? `91${s.phone}` : undefined;
        return (
          <li key={s.id} className="rounded-card bg-surface shadow-card" data-testid="levels-student" data-link={s.link}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)} className="pressable flex min-h-14 w-full items-center gap-3 p-4 text-left" data-testid="levels-open">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-body-strong text-ink">{name}</span>
                <span className={cn("block break-words text-body", s.link === "ok" && lv ? "font-semibold text-brand" : "text-ink-2")} data-testid="levels-now">
                  {status}
                </span>
                {s.link === "ok" && now.badges.length > 0 && <span className="block break-words text-small text-ink-2">{BADGES.filter((b) => now.badges.includes(b)).map((b) => tp(`badge.${b}`)).join(" · ")}</span>}
              </span>
              <ChevronDown className={cn("size-5 shrink-0 text-ink-3 transition-transform duration-150 motion-reduce:transition-none", isOpen && "rotate-180")} aria-hidden />
            </button>
            {isOpen && (
              <div className="step-enter space-y-4 border-t border-line p-4" data-testid="levels-panel">
                {s.link === "ok" && (
                  <>
                    <div role="group" aria-label={t("levelTitle")} className="space-y-2">
                      {[...levels, ...(now.level ? [{ id: null, name: t("none"), meaning: null }] : [])].map((l) => {
                        const on = l.id === now.level;
                        return (
                          <button
                            key={l.id ?? "none"}
                            type="button"
                            aria-pressed={on}
                            disabled={pending}
                            onClick={() => !on && run(s, now, { ...now, level: l.id }, () => setLevel(s.id, l.id), l.id ? t("savedLevel", { name, level: l.name }) : t("savedNone", { name }), true)}
                            className={cn(line, on ? "border-brand bg-brand-tint text-brand" : "border-line text-ink")}
                            data-testid="levels-pick"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block break-words font-semibold">{l.name}</span>
                              {l.meaning && <span className="block break-words text-small text-ink-2">{l.meaning}</span>}
                            </span>
                            {on && <Check className="tick-in size-5 shrink-0" aria-hidden />}
                          </button>
                        );
                      })}
                    </div>
                    {told === s.id && lv && (
                      <div className="space-y-2" data-testid="levels-tell">
                        <p className="text-body font-semibold text-ink">{t("tell")}</p>
                        <CopyShare
                          text={`${s.adult ? t("tellSelf", { level: lv.name, class: className }) : t("tellChild", { child: s.child ?? t("yourChild"), level: lv.name, class: className })}${lv.meaning ? `: ${lv.meaning}` : ""}\n— ${me}`}
                          phone={phone}
                          testId="levels-tell"
                        />
                      </div>
                    )}
                    <div role="group" aria-label={t("badgeTitle")} className="space-y-2">
                      <p className="break-words text-body text-ink-2">{t("badgeTitle")}</p>
                      {BADGES.map((b) => {
                        const on = now.badges.includes(b);
                        const badge = tp(`badge.${b}`);
                        return (
                          <button
                            key={b}
                            type="button"
                            aria-pressed={on}
                            disabled={pending}
                            onClick={() =>
                              run(s, now, { ...now, badges: on ? now.badges.filter((x) => x !== b) : [...now.badges, b] }, () => setBadge(s.id, b, !on), on ? t("tookBack", { name }) : t("savedBadge", { name, badge }), false)
                            }
                            className={cn(line, on ? "border-brand bg-brand-tint font-semibold text-brand" : "border-line text-ink")}
                            data-testid={`levels-badge-${b}`}
                          >
                            <span className="min-w-0 flex-1 break-words">{badge}</span>
                            {on && <Check className="tick-in size-5 shrink-0" aria-hidden />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                {s.link === "waiting" && (
                  <>
                    <p className="text-body text-ink-2">{t("askTip")}</p>
                    <CopyShare
                      text={s.adult ? t("askSelf", { hello, class: className, link, me }) : t("askChild", { hello, child: s.child ?? t("yourChild"), class: className, link, me })}
                      phone={phone}
                      testId="levels-ask"
                    />
                  </>
                )}
                {s.link === "invite" && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={pending} onClick={() => invite(s)} className={`${act} bg-brand text-white`} data-testid="levels-invite">
                      {tr("invite")}
                    </button>
                    <button type="button" disabled={pending} onClick={() => copyInvite(s)} className={`${act} bg-surface text-brand`} data-testid="levels-invite-copy">
                      {tr("copyLink")}
                    </button>
                  </div>
                )}
                {s.link === "own" && <p className="break-words text-body text-ink-2">{t("ownChildTip")}</p>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
