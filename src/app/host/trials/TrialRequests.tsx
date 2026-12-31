"use client";

import { inRange, rangeText } from "@/lib/rules/age-range";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/time-range";
import { decideTrial, finishTrial } from "@/lib/trials/actions";
import { bandText, type HostTrial } from "@/lib/trials/rules";

type Done = "accepted" | "declined" | "enrolled" | "closed";

const primary = "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white disabled:opacity-60";
const secondary = "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink disabled:opacity-60";

/**
 * R5b · what was answered since the app was opened. The phone's Back brings the kept copy of this screen, drawn before the
 * answer: without this it asked "Accept?" again, as if her yes had been lost. Kept with the state it answered, so a row
 * that comes fresh from the server speaks for itself.
 */
const answered = new Map<string, Done>();
const key = (r: HostTrial) => `${r.id} ${r.state} ${r.decide}`;

/** S10d: `only="after"` shows just "After the class → Enrol / Not this time" (host Today, until done). */
export function TrialRequests({ rows, locale, only }: { rows: HostTrial[]; locale: "en" | "hi"; only?: "after" }) {
  const t = useTranslations("hostTrials");
  const waiting = rows.filter((r) => r.state === "requested" && !r.off);
  const after = rows.filter((r) => r.state === "accepted" && r.decide);
  const upcoming = rows.filter((r) => r.state === "accepted" && !r.decide && !r.off);
  const group = (title: string, list: HostTrial[], id: string) =>
    list.length > 0 && (
      <section aria-labelledby={id} className="space-y-2">
        <h2 id={id} className="font-display text-h2 text-ink">{title}</h2>
        <ul className="space-y-2">
          {list.map((r) => (
            <Row key={r.id} r={r} locale={locale} />
          ))}
        </ul>
      </section>
    );
  if (only === "after") return <div data-testid="today-trials-after">{group(t("afterTitle"), after, "tr-after-today")}</div>;
  return (
    <div className="space-y-6" data-testid="trial-requests">
      {group(t("waitingTitle"), waiting, "tr-waiting")}
      {group(t("afterTitle"), after, "tr-after")}
      {group(t("upcomingTitle"), upcoming, "tr-upcoming")}
      {/* S13g1: nothing to answer or enrol: the class didn't take place. The parent sees it in My classes. */}
      {group(t("classOff"), rows.filter((r) => r.off), "tr-off")}
    </div>
  );
}

function Row({ r, locale }: { r: HostTrial; locale: "en" | "hi" }) {
  const t = useTranslations("hostTrials");
  const [done, setDone] = useState(answered.get(key(r)));
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState<{ live: number; capacity: number } | null>(null);
  const [pending, start] = useTransition();
  const who = r.for_self ? t("self") : t("child", { child: r.child ?? "", band: bandText(r.age_band) });
  const run = (work: () => Promise<{ ok: boolean; problem?: string; live?: number; capacity?: number }>, ok: Done) =>
    start(async () => {
      setProblem(null);
      try {
        const res = await work();
        if (res.ok) {
          answered.set(key(r), ok);
          return setDone(ok);
        }
        if (res.problem === "over" && typeof res.live === "number" && typeof res.capacity === "number") return setOver({ live: res.live, capacity: res.capacity });
        setProblem(res.problem === "full" ? t("full") : res.problem === "gone" ? t("gone") : t("failed"));
      } catch {
        setProblem(t("failed"));
      }
    });

  return (
    <li className="rounded-card bg-surface p-4 shadow-card" data-testid="trial-request" data-state={r.state} data-decide={r.decide ? "1" : "0"}>
      {/* Declined / Not this time deletes the child's details: the row keeps its note but no longer shows the name. */}
      {done !== "declined" && done !== "closed" && <p className="break-words text-body-strong text-ink" data-testid="trial-request-who">{who}</p>}
      {/* S10d Part F: a child outside the class's range: her age group beside the class's, so the host can decide. */}
      {!r.for_self && r.batch_band && !inRange(r.age_band, r.batch_band, r.batch_band_to) && (
        <p className="break-words text-small font-semibold text-warn-ink" data-testid="trial-request-ages">
          {t("ageVsClass", { child: bandText(r.age_band), range: rangeText(r.batch_band, r.batch_band_to) })}
        </p>
      )}
      <p className="break-words text-small text-ink-2">{r.parent ? t("parent", { parent: r.parent }) : t("parentNoName")}</p>
      <p className="break-words text-small text-ink-2">{t("when", { batch: r.batch, date: dayDate(r.date, locale), time: timeRange(r.start, r.end) })}</p>

      {done ? (
        <p className="mt-3 flex items-start gap-2 break-words text-body text-success-ink" aria-live="polite" data-testid="trial-request-done" data-done={done}>
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          {done === "accepted" ? t("acceptedNote") : done === "enrolled" ? t("enrolled") : done === "closed" ? t("closed") : t("gone")}
        </p>
      ) : r.off ? null : r.state === "requested" ? (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={pending} aria-busy={pending} className={primary} onClick={() => run(() => decideTrial(r.id, true), "accepted")} data-testid="trial-accept">
            {t("accept")}
          </button>
          <button type="button" disabled={pending} className={secondary} onClick={() => run(() => decideTrial(r.id, false), "declined")} data-testid="trial-decline">
            {t("decline")}
          </button>
        </div>
      ) : r.decide ? (
        <div className="mt-3">
          <p className="text-body-strong text-ink">{r.for_self ? t("enrolAskSelf") : t("enrolAsk", { child: r.child ?? "" })}</p>
          {over ? (
            <div className="mt-2 space-y-2">
              <p className="text-body text-warn-ink">{t("over", over)}</p>
              <div className="flex gap-2">
                <button type="button" disabled={pending} className={primary} onClick={() => run(() => finishTrial(r.id, true, true), "enrolled")} data-testid="trial-enrol-anyway">
                  {t("enrolAnyway")}
                </button>
                <button type="button" disabled={pending} className={secondary} onClick={() => run(() => finishTrial(r.id, false), "closed")}>
                  {t("notThisTime")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={pending} aria-busy={pending} className={primary} onClick={() => run(() => finishTrial(r.id, true), "enrolled")} data-testid="trial-enrol">
                {t("enrol")}
              </button>
              <button type="button" disabled={pending} className={secondary} onClick={() => run(() => finishTrial(r.id, false), "closed")} data-testid="trial-not-this-time">
                {t("notThisTime")}
              </button>
            </div>
          )}
        </div>
      ) : null}
      {problem && <p role="alert" className="mt-2 text-body text-danger">{problem}</p>}
    </li>
  );
}
