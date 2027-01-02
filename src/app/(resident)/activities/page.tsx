import { withWords } from "@/i18n/words";
import { CalendarCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { leaveIfHostView } from "@/lib/auth/mode";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { batchWhen, shortDate, type DayTimes } from "@/lib/roster/format";
import { nthKey } from "@/lib/attendance/nth";
import { dayDate } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { ChildDay, nextWhen } from "@/components/aangan/day/ChildDay";
import { loadMyDay } from "@/lib/day/load";
import { nextOf, type MyDay } from "@/lib/day/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { UpdatesBell } from "@/components/aangan/updates/UpdatesBell";
import { loadMatchCards, loadUnread, type MatchCard } from "@/lib/updates/load";
import { MyClasses, type MyClass } from "./MyClasses";
import { MyTiffin } from "./MyTiffin";
import { loadTiffinMine, type TiffinMine } from "@/lib/food/load";
import type { ConsentCard } from "@/components/aangan/trials/ConsentCards";
import { MyTrials } from "@/components/aangan/trials/MyTrials";
import { loadMyTrials } from "@/lib/trials/load";
import type { MyTrial } from "@/lib/trials/rules";
import { loadMyWaitlist } from "@/lib/waitlist/load";
import type { MyWait } from "@/lib/waitlist/rules";
import { loadMyEvents } from "@/lib/events/load";
import type { MyEvent } from "@/lib/events/rules";
import { MyEvents } from "./MyEvents";
import { MyWaitlist } from "./MyWaitlist";
import { loadMyWeek } from "@/lib/week/load";
import { weekShows, type WeekLine } from "@/lib/week/rules";
import { Questions } from "./Questions";
import { ThisWeek } from "./ThisWeek";

export const metadata = { title: "My classes" };

type Raw = {
  enrollment_id: string;
  status: "trial" | "active" | "left";
  left_on: string | null;
  child_first_name: string | null;
  age_band: string;
  batch_name: string;
  days: number[];
  start_time: string;
  end_time: string;
  day_times: DayTimes | null;
  batch_active: boolean;
  business_name: string;
  host_first_name: string | null;
};

/**
 * My classes (S5: the classes a host added her child to, once she confirmed the invite; linked rows only). R3b: what
 * waits for an answer first, then today, the classes, the waitlist, the week, trials, events and orders.
 */
async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ ts?: string; tk?: string; tf?: string; tt?: string; te?: string }> }) {
  const sp = await searchParams;
  const account = await accountOrGuest();
  // S9b: in host view this tab isn't on the bar; a stale link lands on Today. (An alert's /activities/<id> still opens.)
  await leaveIfHostView();
  const t = await getTranslations("activities");
  let classes: MyClass[] = [];
  let cards: MatchCard[] = [];
  let unread: number | null = null;
  let trials: MyTrial[] = [];
  let consentCards: ConsentCard[] = [];
  let tiffins: TiffinMine[] = [];
  let waits: MyWait[] = [];
  let events: MyEvent[] = [];
  let week: WeekLine[] = [];
  let day: MyDay | null = null;
  let loc: Locale = "en";
  if (account) {
    const supabase = await createSupabaseServer();
    // S8: "Yes, that's us" cards and the updates bell, in the same round trip.
    // S10: trials on top, and the one-time consent card, in the same round trip.
    // S10b: started with the rest (same round trip); read below.
    const extrasP = supabase.rpc("my_extra_classes");
    // S13c: second classes and classes for chosen students (only their parents get them).
    const slotsP = supabase.rpc("my_extra_slots");
    // R2b: a new weekly time that starts next Monday (enrolment → that Monday).
    const fromP = supabase.rpc("my_times_from");
    // S13c run 2: waitlists this parent is on (no position, no count).
    const waitsP = loadMyWaitlist(supabase);
    // S13d1: events this person is going to.
    const eventsP = loadMyEvents(supabase);
    // S13f: the next 7 days in one list, in the same first round.
    const weekP = loadMyWeek(supabase);
    // R3b: today per child with notes, fees and this month's marks (the same read as Home).
    const dayP = loadMyDay(supabase, true);
    const [{ data }, tw, tm, td, twk, tp, locale, c, u, tr, cc, tf] = await Promise.all([
      supabase.rpc("my_classes"),
      getTranslations("when"),
      getTranslations("myClasses"),
      getTranslations("day"),
      getTranslations("week"),
      getTranslations("parentClass"),
      getLocale() as Promise<Locale>,
      loadMatchCards(supabase),
      loadUnread(supabase),
      loadMyTrials(supabase),
      supabase.rpc("my_consent_cards"),
      // S11a Part F: Your tiffin (a linked subscriber's own plan and notices). Same round trip.
      loadTiffinMine(supabase),
    ]);
    tiffins = tf;
    waits = await waitsP;
    events = await eventsP;
    week = await weekP;
    day = await dayP;
    // S10b: the next extra class per enrolment ("Extra class · Sat 14 Dec, 5–6 PM"). A missing function (Production
    // between migration and merge) just shows nothing.
    const xr = await extrasP;
    const nextExtra = new Map<string, { session_date: string; start_time: string; end_time: string }>();
    for (const x of (xr.data ?? []) as { enrollment_id: string; session_date: string; start_time: string; end_time: string }[]) {
      if (!nextExtra.has(x.enrollment_id)) nextExtra.set(x.enrollment_id, x);
    }
    const ts = await getTranslations("slot");
    const nextSlot = new Map<string, { session_date: string; start_time: string; end_time: string; n: number }>();
    for (const x of ((await slotsP).data ?? []) as { enrollment_id: string; session_date: string; start_time: string; end_time: string; n: number }[]) {
      if (!nextSlot.has(x.enrollment_id)) nextSlot.set(x.enrollment_id, x);
    }
    // One line on the card: whichever comes first.
    const extraLine = (id: string): string | null => {
      const x = nextExtra.get(id);
      const s = nextSlot.get(id);
      if (s && (!x || `${s.session_date} ${s.start_time}` < `${x.session_date} ${x.start_time}`))
        return ts("on", { nth: ts(nthKey(s.n)), date: dayDate(s.session_date, locale), time: timeRange(s.start_time, s.end_time) });
      return x ? tm("extraNext", { date: dayDate(x.session_date, locale), time: timeRange(x.start_time, x.end_time) }) : null;
    };
    const today = indiaToday();
    const months = new Map((day?.kids ?? []).map((k) => [k.id, k.month]));
    const nextLine = (id: string): string | null => {
      const l = nextOf(week, id);
      return l && td("nextWhen", { when: l.day === today ? twk("today") : nextWhen(l, today, locale, twk("tomorrow")), time: timeRange(l.start) });
    };
    const cameLine = (id: string): string | null => {
      const m = months.get(id);
      if (!m?.marked) return null;
      return [tp("month", { present: m.present, marked: m.marked }), m.unmarked ? tp("monthUnmarked", { n: m.unmarked }) : null].filter(Boolean).join(" · ");
    };
    trials = tr;
    consentCards = (cc.data ?? []) as ConsentCard[];
    loc = locale;
    cards = c;
    unread = u;
    const L = labelsFrom((k, v) => tw(k as never, v as never));
    const newFrom = ((await fromP).data ?? {}) as Record<string, string>;
    classes = ((data ?? []) as Raw[]).map((c) => ({
      id: c.enrollment_id,
      batch: c.batch_name,
      when: [batchWhen(c.days, c.start_time, c.end_time, L, c.day_times), newFrom[c.enrollment_id] && tw("fromDay", { date: dayDate(newFrom[c.enrollment_id]!, locale) })].filter(Boolean).join(" · "),
      by: c.host_first_name ? tm("with", { page: c.business_name, host: c.host_first_name }) : tm("withNoHost", { page: c.business_name }),
      // U7: the first name is optional (S5), so a nameless child still gets a line: the age band, or "For you" for adults.
      // Never the roster's phone-tail fallback here. Two unnamed same-band children in one class look alike (accepted).
      child: c.child_first_name
        ? tm("child", { name: c.child_first_name })
        : c.age_band === "adults"
          ? tm("forYou")
          : tm("childBand", { band: c.age_band.replace("-", "–") }),
      left: c.status === "left" ? tm("leftOn", { date: shortDate(c.left_on ?? "", locale) }) : null,
      extra: extraLine(c.enrollment_id),
      next: c.status === "left" ? null : nextLine(c.enrollment_id),
      came: c.status === "left" ? null : cameLine(c.enrollment_id),
    }));
  }
  // Someone who has only orders here reads "My orders" (the tab keeps its name, so the bar never changes).
  const classLike = classes.length + cards.length + trials.length + consentCards.length + waits.length + events.length > 0;
  const title = !classLike && tiffins.length > 0 ? t("titleOrders") : t("title");
  return (
    <>
      <TopBar
        title={title}
        action={
          <>
            <ModePill account={account} />
            <UpdatesBell count={unread} />
          </>
        }
      />
      <main className="tab-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-32">
        <h1 className="sr-only">{title}</h1>
        {cards.length + consentCards.length > 0 && <Questions matches={cards} consents={consentCards} locale={loc} />}
        <ChildDay day={day} week={week} locale={loc} />
        {classes.length > 0 && <MyClasses classes={classes} />}
        {waits.length > 0 && <MyWaitlist waits={waits} locale={loc} />}
        {weekShows(week) && <ThisWeek lines={week} today={indiaToday()} locale={loc} />}
        {trials.length > 0 && <MyTrials trials={trials} locale={loc} />}
        {events.length > 0 && <MyEvents events={events} locale={loc} />}
        {tiffins.length > 0 && <MyTiffin tiffins={tiffins} locale={loc} sent={{ sub: sp.ts, kind: sp.tk, from: sp.tf, to: sp.tt, error: sp.te }} />}
        {!classLike && tiffins.length === 0 && <EmptyState icon={<CalendarCheck />} title={t("emptyTitle")} tips={[t("tip1"), t("tip2")]} cta={{ label: t("cta"), href: "/" }} />}
      </main>
    </>
  );
}

export default withWords("app/(resident)/activities/page", ActivitiesPage);
