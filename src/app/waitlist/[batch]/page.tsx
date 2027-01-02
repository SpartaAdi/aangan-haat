import { withWords } from "@/i18n/words";
import { CheckCircle2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { pagePath } from "@/lib/host/rules";
import { labelsFrom } from "@/lib/host/timings";
import { dayDate } from "@/lib/attendance/format";
import { batchWhen } from "@/lib/roster/format";
import { rangeText } from "@/lib/rules/age-range";
import { createSupabaseServer, getUser } from "@/lib/supabase/server";
import { loadWaitlistInfo } from "@/lib/waitlist/load";
import { isUuid, waitlistPath } from "@/lib/waitlist/rules";
import { JoinForm } from "./JoinForm";

export async function generateMetadata() {
  return { title: "Waitlist", robots: { index: false } };
}
export const dynamic = "force-dynamic";

const primary = "pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white";

/**
 * S13c run 2 · Join a full class's waitlist (from the public page, or the link the host shares). Shows only what the
 * public page already shows. No position and no number of people waiting, ever. A seat opened up → the class page.
 */
async function JoinWaitlistPage({ params, searchParams }: { params: Promise<{ batch: string }>; searchParams: Promise<{ done?: string }> }) {
  const [{ batch }, { done }] = await Promise.all([params, searchParams]);
  if (!isUuid(batch)) notFound();
  const supabase = await createSupabaseServer();
  const [w, user, account, t, tt, tc, tw, tp, tcm, locale] = await Promise.all([
    loadWaitlistInfo(supabase, batch),
    getUser(),
    accountOrGuest(),
    getTranslations("waitlist"),
    getTranslations("trial"),
    getTranslations("consentChild"),
    getTranslations("when"),
    getTranslations("pub"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
  ]);
  if (!w) notFound();
  const page = pagePath(w.code, w.page);
  const joined = done === "1" && account !== null;
  if (w.state === "seat" && !joined && !w.own) redirect(page);
  const host = w.host ?? tc("theHost");
  const here = waitlistPath(batch);
  const adults = w.age_band === "adults";
  const when = batchWhen(w.days, w.start, w.end, labelsFrom((k, v) => tw(k as never, v as never)), w.day_times);
  return (
    <>
      <TopBar title={t("title")} start={<BackLink href={page} label={tcm("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12" lang={locale}>
        <HindiOffer />
        <header className="rounded-card bg-surface p-4 shadow-card">
          <h1 className="break-words font-display text-h1 text-ink">{w.batch}</h1>
          <p className="mt-1 break-words text-body text-ink-2">{w.page}</p>
          <p className="break-words text-small text-ink-2">
            {when}{w.new_from && ` · ${tw("fromDay", { date: dayDate(w.new_from, locale) })}`} · {adults ? tp("adults") : tp("ages", { band: rangeText(w.age_band, w.age_band_to) })}
          </p>
        </header>
        {joined ? (
          <section className="space-y-4" data-testid="waitlist-done">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="tick-in mt-0.5 size-6 shrink-0 text-success" aria-hidden />
              <div className="min-w-0" role="status">
                <h2 className="font-display text-h2 text-ink">{t("doneTitle")}</h2>
                <p className="break-words text-body text-ink-2">{t("doneBody", { host })}</p>
              </div>
            </div>
            <Link href="/activities" prefetch={false} className={primary}>
              {tt("seeActivities")}
            </Link>
            {!adults && w.state === "open" && (
              <Link href={here} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="waitlist-another">
                {t("another")}
              </Link>
            )}
          </section>
        ) : w.own || w.state !== "open" ? (
          <section className="space-y-4" data-testid="waitlist-closed">
            <div>
              <h2 className="font-display text-h2 text-ink">{t("closedTitle")}</h2>
              <p className="text-body text-ink-2">{w.own ? t("problems.own") : t("closedBody")}</p>
            </div>
            <Link href={page} prefetch={false} className={primary}>
              {t("seePage")}
            </Link>
          </section>
        ) : (
          <>
            <p className="break-words text-body text-ink-2">{t("intro", { host })}</p>
            {!account ? (
              <Link href={`/signin?next=${encodeURIComponent(here)}`} className={primary} data-testid="waitlist-signin">
                {t("signIn")}
              </Link>
            ) : !user?.phone ? (
              <section className="rounded-card bg-brand-tint p-4" data-testid="waitlist-need-mobile">
                <h2 className="text-body-strong text-ink">{tt("needMobileTitle")}</h2>
                <p className="mt-1 text-body text-ink-2">{tt("needMobileBody")}</p>
                <a href={`/trial/mobile?next=${encodeURIComponent(here)}`} className={`${primary} mt-3`}>
                  {tt("addMobile")}
                </a>
              </section>
            ) : (
              <JoinForm batch={batch} adults={adults} host={host} startBand={w.age_band} />
            )}
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/waitlist/[batch]/page", JoinWaitlistPage);
