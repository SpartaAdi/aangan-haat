import { withWords } from "@/i18n/words";
import { CheckCircle2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { progressAgree, progressStop } from "@/app/(resident)/progress-actions";
import { BackLink } from "@/components/aangan/BackLink";
import { Confirm } from "@/components/aangan/Confirm";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyProgress } from "@/lib/levels/load";
import { progressPath } from "@/lib/levels/rules";
import { isUuid } from "@/lib/waitlist/rules";

export const metadata = { title: "Progress", robots: { index: false } };
export const dynamic = "force-dynamic";

const card = "rounded-card bg-surface p-4 shadow-card";

/** One fact with its date. */
function Fact({ text, note, date, id }: { text: string; note?: string | null; date: string; id: string }) {
  return (
    <li className="flex items-start gap-3 py-3" data-testid={id}>
      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body font-semibold text-ink">{text}</span>
        {note && <span className="block break-words text-body text-ink-2">{note}</span>}
        <span className="block text-small text-ink-2">{date}</span>
      </span>
    </li>
  );
}

/**
 * S13b · One child's level and badges in one class, for their own parent only (or the adult student). First it asks:
 * one unticked box (child-3) and Save. Server-rendered plain forms, so it works without JavaScript; like the Rate
 * screen it sits outside (resident), with no bottom bar. Anyone else gets "not found". Nothing counts down or compares.
 */
async function ProgressPage({ params, searchParams }: { params: Promise<{ enrollment: string }>; searchParams: Promise<{ e?: string; done?: string }> }) {
  const [{ enrollment }, sp] = await Promise.all([params, searchParams]);
  if (!isUuid(enrollment)) notFound();
  if (!(await accountOrGuest())) redirect(`/signin?next=${progressPath(enrollment)}`);
  const [p, t, tc, tb, locale] = await Promise.all([loadMyProgress(enrollment), getTranslations("myProgress"), getTranslations("consentChild"), getTranslations("common"), getLocale()]);
  if (!p) notFound();
  const host = p.host ?? tc("theHost");
  const title = p.adult ? t("rowSelf") : p.child ? t("row", { child: p.child }) : t("rowNoName");
  const sub = `${p.class} · ${p.page}`;
  const day = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const on = (d: string) => day.format(new Date(`${d}T00:00:00Z`));
  const problem = sp.e === "box" ? t("needBox") : sp.e ? t("failed") : null;
  const said = sp.done === "yes" && p.state === "on" ? t("saved", { host }) : sp.done === "stopped" && p.state === "ask" ? t("stopped") : null;
  const stop = (
    <Confirm label={t("stop")} question={t("stopSure")} body={t("stopBody")} yes={t("stopYes")} no={t("stopNo")} action={progressStop} hidden={{ id: enrollment }} testId="progress-stop" />
  );

  return (
    <>
      <TopBar main title={title} start={<BackLink href={p.live ? `/activities/${enrollment}` : "/profile/consents"} label={tb("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32" data-testid="progress" data-state={p.state}>
        <header>
          <p className="mt-1 break-words text-body text-ink-2">{sub}</p>
        </header>
        {said && (
          <p role="status" className="break-words text-body font-semibold text-success-ink" data-testid="progress-said">
            {said}
          </p>
        )}
        {problem && (
          <p role="alert" className="break-words text-body font-semibold text-danger" data-testid="progress-problem">
            {problem}
          </p>
        )}
        {p.state === "ask" && (
          <form action={progressAgree} className={`${card} space-y-4`} data-testid="progress-ask">
            <input type="hidden" name="id" value={enrollment} />
            {p.adult ? (
              <>
                <input type="hidden" name="self" value="1" />
                <p className="break-words text-body text-ink">{t("self", { host })}</p>
              </>
            ) : (
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" name="agree" value="1" className="mt-1 size-6 shrink-0 accent-brand" data-testid="progress-box" />
                <span className="min-w-0 break-words text-body text-ink">{t("box", { child: p.child ?? tc("myChild"), host })}</span>
              </label>
            )}
            <Button type="submit" className="w-full" data-testid="progress-save">
              {p.adult ? t("selfYes") : t("save")}
            </Button>
            <p className="break-words text-small text-ink-2">{t("optional")}</p>
            <Link href="/privacy" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {t("privacy")}
            </Link>
          </form>
        )}
        {p.state === "held" && (
          <section className={`${card} space-y-2`} data-testid="progress-held">
            <p className="break-words text-body text-ink">{t("held")}</p>
            {stop}
          </section>
        )}
        {p.state === "on" && (
          <>
            <section className={card} aria-labelledby="levels-h" data-testid="progress-levels">
              <h2 id="levels-h" className="font-display text-h2 text-ink">{t("levels")}</h2>
              {p.levels.length === 0 ? (
                <p className="mt-1 text-body text-ink-2">{t("noLevels")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {p.levels.map((l, i) => (
                    <Fact key={i} id="progress-level" text={t("reached", { level: l.name })} note={l.meaning} date={on(l.on)} />
                  ))}
                </ul>
              )}
            </section>
            <section className={card} aria-labelledby="badges-h" data-testid="progress-badges">
              <h2 id="badges-h" className="font-display text-h2 text-ink">{t("badges")}</h2>
              {p.badges.length + p.attended.length === 0 ? (
                <p className="mt-1 text-body text-ink-2">{t("noBadges")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {p.badges.map((b) => (
                    <Fact key={b.badge} id={`progress-badge-${b.badge}`} text={t(`badge.${b.badge}`)} date={on(b.on)} />
                  ))}
                  {p.attended.map((a) => (
                    <Fact key={a.n} id={`progress-attended-${a.n}`} text={t("attended", { n: a.n })} date={on(a.on)} />
                  ))}
                </ul>
              )}
            </section>
            <p className="break-words text-body text-ink-2">{t("who", { host })}</p>
            {stop}
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/(focus)/activities/progress/[enrollment]/page", ProgressPage);
