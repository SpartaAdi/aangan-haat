import { withWords } from "@/i18n/words";
import { CalendarDays, CheckCircle2, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { Confirm } from "@/components/aangan/Confirm";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import { TopBar } from "@/components/aangan/TopBar";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { answerEvent, cancelAnswer } from "@/lib/events/actions";
import { loadEvent } from "@/lib/events/load";
import { eventPath, eventWhen, kindWord, oneOf, RSVP_PROBLEMS } from "@/lib/events/rules";
import { pagePath, photoUrl } from "@/lib/host/rules";
import { rangeText } from "@/lib/rules/age-range";
import { formatINR } from "@/lib/rules/format";
import { appOrigin } from "@/lib/site";
import { supabaseConfig } from "@/lib/supabase/config";
import { getUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";
import { Entries } from "./Entries";
import { LanguageForm } from "./LanguageForm";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; left?: string; done?: string; entry?: string }> };
export const dynamic = "force-dynamic";

const load = async (id: string) => (isUuid(id) ? loadEvent(id) : null);

/** WhatsApp preview: name, date, tower. Never how many are going. Still noindex. */
export async function generateMetadata({ params }: Pick<Params, "params">): Promise<Metadata> {
  const { id } = await params;
  const e = await load(id);
  const robots = { index: false, follow: false };
  if (!e) return { robots };
  const [t, tl, locale, origin] = await Promise.all([getTranslations("event"), getTranslations("listing"), getLocale() as Promise<Locale>, appOrigin()]);
  const description = `${t(`kind.${kindWord(e)}`)} · ${eventWhen(e, locale)} · ${e.place === "home" ? tl("tower", { code: e.tower ?? "" }) : tl("clubhouse")}`;
  // Its own day and price are in the words above; the picture shows the host's page without the classes' facts.
  const image = `${origin}/og/p/${e.code}?for=event`;
  return {
    title: e.name,
    description,
    robots,
    openGraph: { type: "website", siteName: "Aangan Haat", title: e.name, description, url: `${origin}${eventPath(e.id)}`, images: [{ url: image, width: 1200, height: 630, alt: e.page }] },
  };
}

const primary = "pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white disabled:opacity-60";
const outline = "pressable inline-flex min-h-12 w-full items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-4 py-2 text-center text-body font-semibold text-ink disabled:opacity-60";
const select = "mt-1 block min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const quiet = "pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4";

/**
 * S13d1 · one event's own page and link. Server-rendered; the only scripts are Share and the buttons' "Saving…".
 * Never public: who is going, how many, the host's flat or number. Going needs sign-in and a mobile; Interested needs
 * sign-in only. Seats are claimed in the database, so the last seat goes once.
 */
async function EventPage({ params, searchParams }: Params) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const e = await load(id);
  if (!e) notFound();
  const [user, store, origin, t, tl, tp, tt, tc, tr, locale] = await Promise.all([
    getUser(),
    cookies(),
    appOrigin(),
    getTranslations("event"),
    getTranslations("listing"),
    getTranslations("pub"),
    getTranslations("trial"),
    getTranslations("common"),
    getTranslations("report"),
    getLocale() as Promise<Locale>,
  ]);
  const here = eventPath(e.id);
  const page = pagePath(e.code, e.page);
  const adults = e.age_band === "adults";
  const full = e.seats_left === 0;
  const open = e.state === "open";
  const going = e.mine?.answer === "going" ? e.mine : null;
  const interested = e.mine?.answer === "interested";
  const problem = oneOf(RSVP_PROBLEMS, q.e);
  const base = supabaseConfig()?.url;
  // G.6: an event that is over or cancelled never says "You're going".
  const still = open || e.state === "started";
  const status = e.state === "open" ? null : t(`state.${e.state}`);

  const form = (
    <form action={answerEvent} className="space-y-3" data-testid="going-form">
      <input type="hidden" name="event" value={e.id} />
      <input type="hidden" name="answer" value="going" />
      <div className={adults ? "" : "grid grid-cols-1 gap-3 min-[360px]:grid-cols-2"}>
        <label className="block min-w-0 text-body-strong text-ink">
          {t("adults")}
          <select name="adults" defaultValue={going?.adults ?? 1} className={select} data-testid="adults">
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        {!adults && (
          <label className="block min-w-0 text-body-strong text-ink">
            {t("children")}
            <select name="children" defaultValue={going?.children ?? 0} className={select} data-testid="children">
              {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      {!adults && <p className="text-small text-ink-2">{t("countAll")}</p>}
      <p className="break-words text-small text-ink-2" data-testid="going-notice">{t("notice")}</p>
      <SubmitButton label={going ? t("saveChange") : t("going")} busy={t("saving")} className={primary} testId="going" />
    </form>
  );
  const interest = !interested && !going && (
    <form action={answerEvent}>
      <input type="hidden" name="event" value={e.id} />
      <input type="hidden" name="answer" value="interested" />
      <SubmitButton label={t("interested")} busy={t("saving")} className={full ? primary : outline} testId="interested" />
      <p className="mt-1 text-small text-ink-2">{t("interestedNote")}</p>
    </form>
  );

  return (
    <>
      {!store.get(LOCALE_COOKIE) && <LanguageForm />}
      <TopBar title={t(`kind.${kindWord(e)}`)} start={<BackLink href={page} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12" data-testid="event" data-state={e.state}>
        {e.photo && base && (
          // eslint-disable-next-line @next/next/no-img-element -- public bucket file, no image service (S4)
          <img src={photoUrl(base, e.page_id, e.photo, "large")} alt="" className="aspect-[4/3] w-full rounded-card bg-sand object-cover" data-testid="event-photo" />
        )}
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{e.name}</h1>
          <Link href={page} prefetch={false} className={`${quiet} max-w-full`} data-testid="event-page">
            <span className="min-w-0 break-words">{e.host ? t("byAt", { host: e.host, page: e.page }) : e.page}</span>
          </Link>
        </header>
        {status && (
          <p role="status" className="break-words rounded-card bg-wait p-4 text-body font-semibold text-ink" data-testid="event-status">{status}</p>
        )}
        <section className="space-y-3 rounded-card bg-surface p-4 shadow-card">
          <p className="flex gap-3 text-body-strong text-ink" data-testid="event-when">
            <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 break-words">{eventWhen(e, locale)}{e.start_date !== e.end_date && <span className="block text-small font-normal text-ink-2">{t("eachDay")}</span>}</span>
          </p>
          <p className="flex gap-3 text-body text-ink" data-testid="event-place">
            <MapPin className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 break-words">{e.place === "home" ? tl("tower", { code: e.tower ?? "" }) : tl("clubhouse")} · {tp("society")}</span>
          </p>
          <p className="flex gap-3 text-body text-ink">
            <Users className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 break-words">{adults ? tp("adults") : tp("ages", { band: rangeText(e.age_band, e.age_band_to) })}</span>
          </p>
          {/* ★ R1-a: an event that is over or cancelled asks nobody to pay. Whoever paid already asks the host. */}
          {e.state !== "over" && e.state !== "cancelled" ? (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
              <p className="min-w-0 text-small text-ink-2" data-testid="event-price">
                {e.price === 0 ? <span className="num-value text-h2 text-success-ink">{tl("free")}</span> : <><span className="num-value text-h2 text-ink">{formatINR(e.price, locale)}</span> {t("perPerson")}<span className="block">{t("payDirect")}</span></>}
              </p>
              {open && e.seats_left !== null && (
                <p className={`text-body font-semibold ${full ? "text-warn-ink" : "text-success-ink"}`} data-testid="event-seats">{full ? t("full") : tl("seatsLeft", { count: e.seats_left })}</p>
              )}
            </div>
          ) : (
            e.state === "cancelled" && e.price > 0 && <p className="break-words border-t border-line pt-3 text-body text-ink" data-testid="event-paid-ask">{e.host ? t("paidAsk", { host: e.host }) : t("paidAskNoName")}</p>
          )}
        </section>
        {e.about && <p className="whitespace-pre-line break-words text-body text-ink-2" data-testid="event-about">{e.about}</p>}

        {problem && (
          <p role="alert" className="break-words rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="event-problem">
            {problem === "entries" && !e.competition ? (
              <Link href="/profile/consents" prefetch={false} className="underline underline-offset-4">{t("entriesOff")}</Link>
            ) : (
              t(`problem.${problem}`, { n: /^\d{1,3}$/.test(q.left ?? "") ? Number(q.left) : 0 })
            )}
          </p>
        )}

        {going && (
          <section className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="going-now">
            <div className="flex items-start gap-2" role="status">
              {still && <CheckCircle2 className={`mt-0.5 size-6 shrink-0 text-success ${q.done === "going" ? "tick-in" : ""}`} aria-hidden />}
              <div className="min-w-0">
                <h2 className="font-display text-h2 text-ink">{t(still ? "youreGoing" : "youSaidGoing")}</h2>
                <p className="break-words text-body text-ink-2">{t("people", { adults: going.adults, children: going.children })}</p>
              </div>
            </div>
            {open && (
              <>
                <details className="group" data-testid="change-people">
                  <summary className={`${quiet} cursor-pointer list-none group-open:hidden [&::-webkit-details-marker]:hidden`}>{t("change")}</summary>
                  <div className="pt-2">{form}</div>
                </details>
                <Confirm label={t("cantCome")} question={t("cantComeSure")} body={t(e.competition ? "cantComeBodyComp" : "cantComeBody")} yes={t("cantComeYes")} no={t("cantComeNo")} action={cancelAnswer} hidden={{ event: e.id }} testId="cancel-going" />
              </>
            )}
          </section>
        )}

        {going && e.entries && <Entries e={e} childCount={going.children} said={q.entry} locale={locale} />}

        {e.own ? (
          <Link href={`/host/events/${e.id}`} prefetch={false} className={outline} data-testid="event-manage">{t("manage")}</Link>
        ) : (
          open && !going && (
            <section className="space-y-4" data-testid="event-answer">
              {!user ? (
                <div>
                  <Link href={`/signin?next=${encodeURIComponent(here)}`} className={primary} data-testid="event-signin">{full ? t("signInInterested") : t("signIn")}</Link>
                  <p className="mt-1 text-small text-ink-2">{t("signInNote")}</p>
                </div>
              ) : (
                <>
                  {interested && (
                    <div className="rounded-card bg-surface p-4 shadow-card" data-testid="interested-now">
                      <p role="status" className="break-words text-body font-semibold text-ink">{t("youreInterested")}</p>
                      <p className="text-small text-ink-2">{t("interestedNote")}</p>
                      <form action={cancelAnswer}>
                        <input type="hidden" name="event" value={e.id} />
                        <SubmitButton label={t("notInterested")} busy={t("saving")} className={quiet} testId="not-interested" />
                      </form>
                    </div>
                  )}
                  {full ? (
                    interest || null
                  ) : user.phone ? (
                    form
                  ) : (
                    <section className="rounded-card bg-brand-tint p-4" data-testid="event-need-mobile">
                      <h2 className="text-body-strong text-ink">{tt("needMobileTitle")}</h2>
                      <p className="mt-1 break-words text-body text-ink-2">{t("needMobile")}</p>
                      <a href={`/trial/mobile?next=${encodeURIComponent(here)}`} className={`${primary} mt-3`}>{tt("addMobile")}</a>
                    </section>
                  )}
                  {!full && interest}
                </>
              )}
            </section>
          )
        )}

        {(open || e.state === "started") && (
          <section className="border-t border-line pt-5">
            <ShareButtons url={`${origin}${here}`} name={`${e.name} · ${eventWhen(e, locale)}`} quiet />
          </section>
        )}
        {!e.own && e.state !== "page_off" && <a href={`/report/${e.code}`} className="inline-flex min-h-11 items-center text-small text-ink-3 underline underline-offset-4" data-testid="report-link">{tr("link")}</a>}
      </main>
    </>
  );
}

export default withWords("app/event/[id]/page", EventPage);
