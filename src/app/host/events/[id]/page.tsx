import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { Confirm } from "@/components/aangan/Confirm";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { firstName } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { cancelEvent } from "@/lib/events/actions";
import { loadHostEvent } from "@/lib/events/load";
import { eventPath, eventWhen, kindWord, messagesFor, MESSAGES, oneOf } from "@/lib/events/rules";
import { appOrigin } from "@/lib/site";
import { isUuid } from "@/lib/waitlist/rules";
import { Goers } from "./Goers";

export const metadata = { title: "Your event" };
export const dynamic = "force-dynamic";

const outline = "pressable inline-flex min-h-12 items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-3 py-2 text-center text-body font-semibold text-ink";

/** S13d1 · one event: how many, the ready message, who's coming (first name, tower, how many, WhatsApp). Never a flat. */
async function HostEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; m?: string; e?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/events");
  const e = isUuid(id) ? await loadHostEvent(id) : null;
  if (!e) redirect("/host/events");
  const [t, te, tl, tc, tm, locale, origin] = await Promise.all([
    getTranslations("events"),
    getTranslations("event"),
    getTranslations("listing"),
    getTranslations("common"),
    getTranslations("hostMore"),
    getLocale() as Promise<Locale>,
    appOrigin(),
  ]);
  const when = eventWhen(e, locale);
  const place = e.place === "home" ? tl("tower", { code: e.tower ?? "" }) : tl("clubhouse");
  const url = `${origin}${eventPath(e.id)}`;
  const me = firstName(account.profile.full_name) || e.page;
  const on = e.status === "on" && !e.over;
  const open = on && e.live;
  const words = { event: e.name, when, place, url, me };
  const texts = e.going.length > 0 ? messagesFor(e).map((kind) => ({ kind, text: [t(`tpl.${kind}`, words), kind !== "cancel" && e.place === "home" ? t("tpl.flat") : null, me].filter(Boolean).join("\n") })) : [];
  const m = oneOf(MESSAGES, q.m) ?? undefined;
  const left = e.seats !== null && e.people !== null ? Math.max(e.seats - e.people, 0) : null;
  const note = q.saved === "1" ? t("saved") : m === "change" && texts.length ? t("tellChange") : m === "cancel" && e.status === "cancelled" ? (texts.length ? t("tellCancel") : t("cancelled")) : null;
  return (
    <>
      <TopBar title={t("oneTitle")} start={<BackLink href="/host/events" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12" data-testid="host-event-page" data-status={e.status}>
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{e.name}</h1>
          <p className="break-words text-body text-ink-2">{te(`kind.${kindWord(e)}`)} · {when}</p>
          <p className="break-words text-body text-ink-2">{place}</p>
        </header>
        {note && <p role="status" className="break-words rounded-card bg-brand-tint p-4 text-body font-semibold text-ink" data-testid="event-note">{note}</p>}
        {q.e === "failed" && <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger">{t("problem.failed")}</p>}
        {!on && <p className="rounded-card bg-wait p-4 text-body font-semibold text-ink" data-testid="event-off">{e.status === "cancelled" ? te("state.cancelled") : te("state.over")}</p>}
        {on && !e.live && <p className="break-words rounded-card bg-wait p-4 text-body text-ink" data-testid="event-hidden">{t("hidden")}</p>}
        <section className="rounded-card bg-surface p-4 shadow-card" data-testid="event-counts">
          {e.people === null ? (
            <p className="text-body text-ink-2">{t("gone")}</p>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2 text-body text-ink-2">
                <span className="num-value text-h1 text-ink" data-testid="event-people">{e.people}</span> {t("comingWord", { n: e.people })}
              </p>
              <p className="break-words text-body text-ink-2">
                {[on ? (left === null ? t("noLimit") : left === 0 ? te("full") : tl("seatsLeft", { count: left })) : null, t("interestedN", { n: e.interested ?? 0 })].filter(Boolean).join(" · ")}
              </p>
            </>
          )}
        </section>
        {open && (
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/host/events/${id}/edit`} prefetch={false} className={outline} data-testid="event-edit">{t("edit")}</Link>
            <Link href={eventPath(id)} prefetch={false} className={outline} data-testid="event-see">{t("see")}</Link>
          </div>
        )}
        {e.competition && e.started && e.status === "on" && e.people !== null && (
          <Link href={`/host/events/${id}/results`} prefetch={false} className={`${outline} w-full`} data-testid="event-results">{t("results")}</Link>
        )}
        {open && !e.started && e.place === "clubhouse" && (
          <Link href={`/host/events/clubhouse?event=${id}`} prefetch={false} className={`${outline} w-full`} data-testid="event-clubhouse">{tm("clubhouseRow")}</Link>
        )}
        {e.people !== null && <Goers key={m ?? "x"} goers={e.going.map(({ entries, ...g }) => ({ ...g, line: entries?.length ? t("enteredLine", { names: entries.map((x) => x.child).join(", ") }) : undefined }))} texts={texts} first={m} />}
        {open && (
          <section className="space-y-2 border-t border-line pt-5">
            <h2 className="font-display text-h2 text-ink">{t("share")}</h2>
            <ShareButtons url={url} name={`${e.name} · ${when}`} quiet />
          </section>
        )}
        {on && (
          <Confirm label={t("cancel")} question={t("cancelSure")} body={t(e.competition ? "cancelBodyComp" : "cancelBody")} yes={t("cancelYes")} no={t("cancelNo")} action={cancelEvent} hidden={{ event: id }} testId="event-cancel" />
        )}
      </main>
    </>
  );
}

export default withWords("app/host/events/[id]/page", HostEventPage);
