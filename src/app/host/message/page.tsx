import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FamiliesOffer } from "@/components/aangan/OfferCard";
import { TopBar } from "@/components/aangan/TopBar";
import { SideSwitch } from "@/components/aangan/WorkSwitch";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday, weekday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFamiliesOffer } from "@/lib/families/load";
import { loadPageOfBatch } from "@/lib/host/load";
import { timeRange } from "@/lib/host/timings";
import { isMessageKind, type MessageKind, type Recipient } from "@/lib/message/compose";
import { timeOnDay, type DayTimes } from "@/lib/roster/format";
import { cn } from "@/lib/utils";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadHostTrials } from "@/lib/trials/load";
import { HOLIDAY_COOKIE, trialsBetween } from "@/lib/trials/rules";
import { BackToToday } from "../attendance/BackToToday";
import { MessageFlow, type FlowBatch } from "./MessageFlow";

export const metadata = { title: "Message" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

type Q = { kind?: string; batch?: string; date?: string; start?: string; end?: string; back?: string; on?: string; wa?: string; extra?: string; to?: string; off?: string; still?: string };
type EnrollmentRow = {
  id: string;
  batch_id: string;
  student: { child_first_name: string | null; parent_name: string | null; parent_phone: string | null; parent_profile_id: string | null; consent_state: string; purged_at: string | null } | null;
};

/**
 * S8 · Message (host Today's third tile), this page only. Template chip → recipients → Send. After a cancel, a time
 * change or a Remove, the screen opens on step 2 with the class picked and the text filled in (?kind=&batch=&date=…).
 * Parents' numbers never reach this page: only first names and the last 4 digits.
 */
export default async function MessagePage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/message");
  const supabase = await createSupabaseServer();
  // R2a: the page of the batch she came from, else the class page in use.
  const page = await loadPageOfBatch(supabase, q.batch && UUID.test(q.batch) ? q.batch : null);
  if (!page) redirect("/host");
  const today = indiaToday();
  const [t, te, locale, batchesRes, offer] = await Promise.all([
    getTranslations("message"),
    getTranslations("extraClass"),
    getLocale() as Promise<Locale>,
    supabase.from("batch").select("id, name, days, start_time, end_time, day_times").eq("business_id", page.id).eq("active", true).order("start_time").order("name"),
    // O4 only on a plain visit, never when this screen opens with a message to finish.
    q.kind ? false : loadFamiliesOffer(page.id),
  ]);
  const raw = (batchesRes.data ?? []) as { id: string; name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null }[];
  const enrRes = raw.length
    ? await supabase
        .from("enrollment")
        .select("id, batch_id, student:student_id (child_first_name, parent_name, parent_phone, parent_profile_id, consent_state, purged_at)")
        .in("batch_id", raw.map((b) => b.id))
        .in("status", ["trial", "active"])
    : { data: [] };
  const people = new Map<string, Recipient[]>();
  for (const r of (enrRes.data ?? []) as unknown as EnrollmentRow[]) {
    const s = r.student;
    if (!s || s.purged_at) continue;
    const list = people.get(r.batch_id) ?? [];
    list.push({
      e: r.id,
      child: s.child_first_name,
      parent: s.parent_name?.trim().split(/\s+/)[0] || null,
      tail: (s.parent_phone ?? "").slice(-4),
      app: !!s.parent_profile_id && s.consent_state === "parent_confirmed",
    });
    people.set(r.batch_id, list);
  }
  const batches: FlowBatch[] = raw.map((b) => ({
    id: b.id,
    name: b.name,
    days: b.days,
    people: (people.get(b.id) ?? []).sort((x, y) => (x.child ?? x.parent ?? "~").localeCompare(y.child ?? y.parent ?? "~")),
  }));

  // Arriving from a cancel / time change / Remove: step 2 with the text filled in.
  const picked = q.batch && UUID.test(q.batch) ? raw.find((b) => b.id === q.batch) : undefined;
  const kind: MessageKind | null = isMessageKind(q.kind) ? q.kind : null;
  let text = "";
  let saved: string | null = null;
  if (picked && kind && q.date && ISO_DAY.test(q.date) && q.date >= today && q.date <= addDays(today, 60)) {
    const date = dayDate(q.date, locale);
    const usual = timeOnDay(weekday(q.date), picked.start_time, picked.end_time, picked.day_times);
    const v = { batch: picked.name, date, page: page.name };
    const times = q.start && q.end && HHMM.test(q.start) && HHMM.test(q.end) ? timeRange(q.start, q.end) : null;
    const [s1, s2] = (q.still ?? "").split("-");
    // S13c: the normal class is off but a second one is still on / a second class was removed.
    if (kind === "cancel" && s1 && s2 && HHMM.test(s1) && HHMM.test(s2)) text = t("tpl.cancelStill", { ...v, usual: timeRange(...usual), time: timeRange(s1, s2) });
    else if (kind === "custom" && q.off === "1" && times) text = t("tpl.slotOff", { ...v, time: times });
    else if (kind === "cancel") text = t("tpl.cancel", v);
    else if (kind === "time" && q.back === "1") text = t("tpl.back", { ...v, time: timeRange(...usual) });
    else if (kind === "time" && q.start && q.end && HHMM.test(q.start) && HHMM.test(q.end))
      text = t("tpl.time", { ...v, time: timeRange(q.start, q.end), usual: timeRange(...usual) });
    else if (kind === "custom" && q.on === "1") text = t("tpl.on", { ...v, time: timeRange(...usual) });
    // S10b: after "Save extra class" (Q2): "Extra class: {batch} · Sat 14 Dec, 5–6 PM".
    else if (kind === "custom" && q.extra === "1" && q.start && q.end && HHMM.test(q.start) && HHMM.test(q.end)) {
      text = t("tpl.extra", { ...v, time: timeRange(q.start, q.end) });
      saved = te("savedBanner", { date });
    }
  }

  // S13g1: someone with an accepted trial on a day she just changed. Aangan shows them the change; she has no number to
  // call and no box to fill, so this is one line.
  const changedDay = text && picked && q.date && (kind === "cancel" || kind === "time" || q.on === "1") ? q.date : null;
  const [hBatch, hFrom, hTo] = q.kind && q.kind !== "holiday" ? [] : ((await cookies()).get(HOLIDAY_COOKIE)?.value ?? "").split(".");
  const holiday = hBatch && hFrom && hTo && (hBatch === "all" || UUID.test(hBatch)) && ISO_DAY.test(hFrom) && ISO_DAY.test(hTo) ? { batch: hBatch === "all" ? null : hBatch, from: hFrom, to: hTo } : null;
  const trials = changedDay || holiday ? await loadHostTrials(supabase) : [];
  const onDay = changedDay && picked ? trialsBetween(trials, picked.id, changedDay, changedDay, kind === "cancel") : 0;
  const inHoliday = holiday ? trialsBetween(trials.filter((r) => raw.some((b) => b.id === r.batch_id)), holiday.batch, holiday.from, holiday.to, true) : 0;

  // S13c: a class for chosen students → only their parents are ticked. Whenever ?to= is there, it is never the whole
  // batch: ids that aren't in this class drop out, and with none left the screen asks who.
  const inClass = new Set((picked && people.get(picked.id))?.map((p) => p.e));
  const chosen = q.to === undefined ? undefined : q.to.split(",").filter((e) => inClass.has(e));

  return (
    <>
      <TopBar title={t("title")} start={<BackToToday />} />
      {!q.kind && (
        <div className="mx-auto max-w-lg px-4 pt-2 empty:hidden">
          <SideSwitch door="message" at={page.id} />
        </div>
      )}
      {saved && (
        <p role="status" className="mx-auto mt-2 max-w-lg break-words px-4 text-body font-semibold text-success-ink" data-testid="extra-saved">
          {saved}
        </p>
      )}
      {onDay + inHoliday > 0 && (
        <p
          role="status"
          className={cn("mx-auto mb-3 mt-2 max-w-lg break-words px-4 text-body text-ink-2", inHoliday > 0 && "hidden [&:has(~main_[data-testid=msg-text])]:block")}
          data-testid="msg-trials"
        >
          {onDay > 0 ? t("trialNote", { n: onDay }) : t("trialNoteHoliday", { n: inHoliday })}
        </p>
      )}
      {/* Only while "What's it about?" shows (the steps change on the phone, so CSS decides; an old browser shows none). */}
      {offer && (
        <aside className="mx-auto hidden max-w-lg px-4 pt-2 [&:has(~main_[data-testid=msg-kinds])]:block">
          <FamiliesOffer page={page.id} />
        </aside>
      )}
      <MessageFlow
        batches={batches}
        page={page.name}
        pageId={page.id}
        first={picked?.id}
        today={today}
        locale={locale}
        start={text && picked && kind ? { kind, batch: picked.id, text, chosen } : kind === "holiday" && picked ? { kind: "holiday", batch: picked.id, text: "" } : null}
        linkGone={q.wa === "gone"}
      />
    </>
  );
}
