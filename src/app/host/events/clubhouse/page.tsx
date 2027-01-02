import { withWords } from "@/i18n/words";
import { DateField } from "@/components/aangan/DateField";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import type { ClubhouseAsk, ClubhouseWords } from "@/lib/events/clubhouse";
import { loadHostEvent } from "@/lib/events/load";
import { canAskClubhouse, MESSAGE_MAX, NAME_MAX, type HostEvent } from "@/lib/events/rules";
import { loadMyPagesOnce } from "@/lib/host/load";
import { isUuid } from "@/lib/waitlist/rules";
import { AskClubhouse } from "./AskClubhouse";

export const metadata = { title: "Ask for the clubhouse" };
export const dynamic = "force-dynamic";

/** The message's words in one language; {what}, {date}, {time} and {people} are filled in on her phone. */
async function wordsIn(locale: Locale, e: HostEvent | null): Promise<ClubhouseWords> {
  const t = await getTranslations({ locale, namespace: "clubhouse.tpl" as const });
  const n = e?.people ?? 0;
  const m = e?.interested ?? 0;
  return {
    hello: t("hello"),
    what: t.raw("what") as string,
    date: t.raw("date") as string,
    time: t.raw("time") as string,
    people: t.raw("people") as string,
    // Real counts only, and no line at 0.
    support: n && m ? t("both", { n, m }) : n ? t("coming", { n }) : m ? t("interested", { m }) : "",
    days: e && e.end_date !== e.start_date ? dateRange(e.start_date, e.end_date, locale) : "",
    flat: t("flat"),
    thanks: t("thanks"),
  };
}

/** One field. `name` is only for AskClubhouse to read it by: there is no form, so it's never sent. */
function Field({ name, label, value, ...input }: { name: Exclude<keyof ClubhouseAsk, "camp">; label: string; value: string } & Omit<ComponentProps<"input">, "value" | "name">) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={`ask-${name}`} className="block text-body-strong text-ink">{label}</label>
      <input type="text" autoComplete="off" {...input} id={`ask-${name}`} name={name} defaultValue={value} className="block min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand" data-testid={`ask-${name}`} />
    </div>
  );
}

/**
 * S13d2 · Ask for the clubhouse (More, or her own upcoming clubhouse event). A ready message to the society office.
 * Needs no switch, saves nothing, sends nothing. `?event=` is only the event's id; nothing she types is in the address.
 */
async function ClubhousePage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const [{ event }, account] = await Promise.all([searchParams, accountOrGuest()]);
  if (!account) redirect("/signin?as=host&next=/host/events/clubhouse");
  const pages = await loadMyPagesOnce();
  if (!canAskClubhouse(pages)) redirect("/host/more");
  const found = isUuid(event) ? await loadHostEvent(event) : null;
  const e = found && found.place === "clubhouse" && found.status === "on" && !found.started && !found.over ? found : null;
  const [t, tc, te, locale, en, hi] = await Promise.all([getTranslations("clubhouse"), getTranslations("common"), getTranslations("events"), getLocale() as Promise<Locale>, wordsIn("en", e), wordsIn("hi", e)]);
  const me = firstName(account.profile.full_name) || (pages.find((p) => !p.closed_at)?.name ?? "");
  const start: ClubhouseAsk = { what: e?.name ?? "", date: e?.start_date ?? "", camp: !!e && e.end_date !== e.start_date, from: e?.start ?? "", until: e?.end ?? "", people: e?.seats ? String(e.seats) : "" };
  return (
    <>
      <TopBar main title={t("title")} start={<BackLink href={e ? `/host/events/${e.id}` : "/host/more"} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12" data-testid="clubhouse">
        <header>
          <p className="break-words text-body text-ink-2">{t("intro")}</p>
        </header>
        <AskClubhouse key={e?.id ?? "new"} start={start} words={{ en, hi }} me={me} lang={locale} max={MESSAGE_MAX}>
          <Field name="what" label={t("what")} value={start.what} maxLength={NAME_MAX} placeholder={t("whatHint")} />
          <DateField id="ask-date" name="date" label={t("date")} defaultValue={start.date} min={indiaToday()} data-testid="ask-date" />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
            <Field name="from" label={t("from")} value={start.from} type="time" />
            <Field name="until" label={t("until")} value={start.until} type="time" />
          </div>
          <Field name="people" label={t("people")} value={start.people} inputMode="numeric" maxLength={4} />
        </AskClubhouse>
        <p className="text-small text-ink-2">{te("messageNote")}</p>
      </main>
    </>
  );
}

export default withWords("app/host/events/clubhouse/page", ClubhousePage);
