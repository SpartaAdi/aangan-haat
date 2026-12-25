import { DateField } from "@/components/aangan/DateField";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { addDays, indiaToday, weekday, type IsoDate } from "@/lib/attendance/rules";
import { loadSlots, nthKey } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPages } from "@/lib/host/load";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import { timeOnDay } from "@/lib/roster/format";
import { loadBatches } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { addExtraClass, addSecondClass } from "../../batches/actions";
import { SaveButton } from "./SaveButton";

export const metadata = { title: "Extra class" };
export const dynamic = "force-dynamic";

type Q = { batch?: string; every?: string; more?: string; err?: string; d?: string; s?: string; e?: string; w?: string; p?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const PROBLEMS = ["taken", "invalid", "times", "failed", "overlap", "full", "pick"] as const;
/** S13c: at most 2 extra ones a day beside the normal class (the database's rule). */
const MAX_SLOTS = 2;
/** S10b's database rule: an extra class at most 60 days ahead. */
const EXTRA_MAX_DAYS = 60;
type Problem = (typeof PROBLEMS)[number];

const chip =
  "pressable inline-flex min-h-11 cursor-pointer items-center justify-center rounded-pill border-[1.5px] border-line bg-surface px-3 text-body font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40";
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/** The batch's students (first name, else the parent's, else the number's last 4 digits). Never a flat. */
async function loadPeople(supabase: SupabaseClient, batchId: string): Promise<{ id: string; name: string | null; tail: string }[]> {
  const { data } = await supabase
    .from("enrollment")
    .select("id, student:student_id!inner(child_first_name, parent_name, parent_phone, purged_at)")
    .eq("batch_id", batchId)
    .in("status", ["trial", "active"])
    .is("student.purged_at", null);
  type Raw = { id: string; student: { child_first_name: string | null; parent_name: string | null; parent_phone: string | null } };
  return ((data ?? []) as unknown as Raw[])
    .map((r) => ({ id: r.id, name: r.student.child_first_name ?? r.student.parent_name, tail: (r.student.parent_phone ?? "").slice(-4) }))
    .sort((a, b) => (a.name ?? "~").localeCompare(b.name ?? "~"));
}

/** As long as the usual class, starting at `from` (the end of that day's last class); the usual time if it won't fit. */
function rightAfter(start: string, end: string, from: string): [string, string] {
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  const text = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  const to = min(from) + (min(end) - min(start));
  return to < 24 * 60 ? [from, text(to)] : [start, end];
}

/** Save: a plain form post (works before any JS loads); on success, Message step 2 opens prefilled (Q2). */
async function save(form: FormData) {
  "use server";
  const batch = String(form.get("batch") ?? "");
  // S10d Part B: "A later date" (up to 60 days) wins over the chips when filled in.
  const later = String(form.get("later") ?? "");
  const date = ISO_DAY.test(later) ? later : String(form.get("date") ?? "");
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  // S13c (Scheduling On): chosen students → their own class; whole batch on a day that already has one → a 2nd class.
  const second = form.get("second") === "1";
  const some = second && form.get("who") === "some";
  const students = some ? form.getAll("student").map(String) : null;
  let r = some ? await addSecondClass(batch, date, start, end, students) : await addExtraClass(batch, date, start, end);
  if (!r.ok && r.problem === "taken" && second) r = await addSecondClass(batch, date, start, end, null);
  if (!r.ok) {
    const back = new URLSearchParams({ batch, err: r.problem, d: date, s: start, e: end });
    if (some) back.set("w", "some");
    if (students?.length) back.set("p", students.join(","));
    if (form.get("more") === "1") back.set("more", "1");
    redirect(`/host/today/extra?${back.toString()}`);
  }
  const next = new URLSearchParams({ kind: "custom", extra: "1", batch, date, start, end });
  // Only the chosen students' parents are ticked on the Message screen, never the whole batch.
  if (students) next.set("to", students.join(","));
  redirect(`/host/message?${next.toString()}`);
}

/**
 * S10b · Extra class (Today → "Extra class today"): one class on one date; the batch's weekdays never change.
 * Batch (skipped when there's one) → day (today; "Another day" = next 14 days) → time (the usual one) → Save.
 * Server-rendered only, so host Today's first load is unchanged.
 */
export default async function ExtraClassPage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today/extra");
  const supabase = await createSupabaseServer();
  // R2a: the batches of every class page of hers, as on Today; no page has to be switched first.
  const pages = (await loadMyPages(supabase)).filter((p) => p.type === "class" && !p.closed_at);
  if (!pages.length) redirect("/host");
  const [t, tt, tr, tc, ts, ta, locale, batches, features] = await Promise.all([
    getTranslations("extraClass"),
    getTranslations("today"),
    getTranslations("roster"),
    getTranslations("common"),
    getTranslations("slot"),
    getTranslations("attendance"),
    getLocale() as Promise<Locale>,
    Promise.all(pages.map((p) => loadBatches(supabase, p.id).then((bs) => bs.map((b) => ({ ...b, page: p.name }))))).then((all) => all.flat()),
    loadFeatures(),
  ]);
  if (!batches.length) redirect("/host/batches/new");
  // S13c: off → exactly the S10b screen.
  const second = features.tools.scheduling;
  const today = indiaToday();
  // "Add Thursday every week instead": the same list, each batch opens its own form with that day ticked.
  const every = q.every === "1";
  if (every && batches.length === 1) redirect(`/host/batches/${batches[0]!.id}/edit?day=${weekday(today)}`);
  const picked = every ? undefined : batches.length === 1 ? batches[0]! : batches.find((b) => q.batch && UUID.test(q.batch) && b.id === q.batch);

  // Step 1 (several batches): pick one.
  if (!picked) {
    return (
      <>
        <TopBar title={every ? tt("addToday") : t("title")} start={<BackLink href="/host/today" label={tc("back")} />} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          <h1 className="font-display text-h1 text-ink">{every ? tt("addTodayTitle") : t("whichBatch")}</h1>
          <p className="text-body text-ink-2">{every ? tt("addTodayBody", { day: weekdayName(today, locale) }) : t("intro")}</p>
          <ul className="lines" data-testid="extra-batches">
            {batches.map((b) => (
              <li key={b.id}>
                <Link href={every ? `/host/batches/${b.id}/edit?day=${weekday(today)}` : `/host/today/extra?batch=${b.id}`} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="extra-batch">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-body-strong text-ink">{b.name}</span>
                    <span className="block break-words text-small text-ink-2">{[timeRange(b.start_time, b.end_time), pages.length > 1 ? b.page : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </main>
      </>
    );
  }

  // Days the batch doesn't run in the next 14 (a cancelled weekly date may become the extra class; Q1). S10d Part B:
  // any later date up to 60 days through "A later date"; the database checks it (one class a day, ≤ 60 days).
  const last = addDays(today, 14);
  const farthest = addDays(today, EXTRA_MAX_DAYS);
  const [extrasRes, cancelsRes, slots, people] = await Promise.all([
    supabase.from("batch_extra_session").select("session_date").eq("batch_id", picked.id).gte("session_date", today).lte("session_date", last),
    supabase.from("batch_cancel").select("session_date").eq("batch_id", picked.id).gte("session_date", today).lte("session_date", last),
    second ? loadSlots(supabase, picked.id, today, last) : [],
    second ? loadPeople(supabase, picked.id) : [],
  ]);
  const taken = new Set(((extrasRes.data ?? []) as { session_date: string }[]).map((r) => r.session_date));
  const cancelled = new Set(((cancelsRes.data ?? []) as { session_date: string }[]).map((r) => r.session_date));
  const free = (d: IsoDate) => !taken.has(d) && (!picked.days.includes(weekday(d)) || cancelled.has(d));
  const days: IsoDate[] = [];
  // S13c: with Scheduling On a day that has a class can be picked too (until it has 2 extra ones).
  const slotsOn = (d: IsoDate) => slots.filter((s) => s.session_date === d).length;
  const classesOn = (d: IsoDate) => (free(d) ? 0 : 1) + slotsOn(d);
  const open = (d: IsoDate) => (second ? slotsOn(d) < MAX_SLOTS : free(d));
  for (let d = today; d <= last; d = addDays(d, 1)) if (open(d)) days.push(d);
  const todayFree = open(today);
  const dayLabel = (d: IsoDate) => {
    const day = d === today ? t("todayChip", { date: dayDate(d, locale) }) : dayDate(d, locale);
    return second && classesOn(d) > 0 ? t("dayNth", { day, nth: ts(nthKey(classesOn(d) + 1)) }) : day;
  };
  const more = q.more === "1" || !todayFree;
  const shown = more ? days : days.filter((d) => d === today);
  const wanted = q.d && ISO_DAY.test(q.d) && days.includes(q.d) ? q.d : todayFree ? today : (days[0] ?? "");
  const laterWanted = q.d && ISO_DAY.test(q.d) && q.d > last && q.d <= farthest ? q.d : "";
  // On a day that already has a class, start right after the last one (same length) instead of at a taken time.
  const usual = wanted ? timeOnDay(weekday(wanted), picked.start_time, picked.end_time, picked.day_times) : null;
  const lastEnd = [...(wanted && usual && !free(wanted) ? [usual[1]] : []), ...slots.filter((x) => x.session_date === wanted).map((x) => x.end_time)].sort().pop();
  const [s0, e0] = second && usual && lastEnd ? rightAfter(usual[0], usual[1], lastEnd) : [picked.start_time, picked.end_time];
  const start = q.s && HHMM.test(q.s) ? q.s : s0;
  const end = q.e && HHMM.test(q.e) ? q.e : e0;
  const ticked = new Set((q.p ?? "").split(","));
  const times = Array.from(new Set([...TIME_OPTIONS, picked.start_time, picked.end_time, start, end])).sort();
  const problem = PROBLEMS.includes(q.err as Problem) ? (q.err as Problem) : null;
  const backHref = batches.length > 1 ? "/host/today/extra" : "/host/today";

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href={backHref} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{t("heading")}</h1>
          <p className="mt-1 break-words text-body text-ink-2" data-testid="extra-batch-name">{picked.name}</p>
          <p className="mt-1 text-small text-ink-3">{t("intro")}</p>
        </header>
        <form action={save} className="group/form space-y-5" data-testid="extra-form">
          <input type="hidden" name="batch" value={picked.id} />
          {more && <input type="hidden" name="more" value="1" />}
          {second && (
            <>
              <input type="hidden" name="second" value="1" />
              <fieldset>
                <legend className="mb-2 text-body font-semibold text-ink">{t("who")}</legend>
                <div className="flex flex-wrap gap-2" data-testid="extra-who">
                  <label className={chip}>
                    <input id="extra-who-all" type="radio" name="who" value="all" defaultChecked={q.w !== "some"} className="sr-only" data-testid="extra-who-all" />
                    {t("whoAll")}
                  </label>
                  <label className={chip}>
                    <input type="radio" name="who" value="some" defaultChecked={q.w === "some"} className="sr-only" data-testid="extra-who-some" />
                    {t("whoSome")}
                  </label>
                </div>
              </fieldset>
              {/* No JavaScript: the list hides itself while "Whole batch" is picked. */}
              <fieldset className="group-has-[#extra-who-all:checked]/form:hidden" data-testid="extra-people">
                <legend className="mb-1 text-body font-semibold text-ink">{t("tick")}</legend>
                <p className="mb-2 text-small text-ink-3">{t("tickNote")}</p>
                <ul className="space-y-1 rounded-card bg-surface p-2 shadow-card">
                  {people.map((p) => (
                    <li key={p.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-chip px-2">
                        <input type="checkbox" name="student" value={p.id} defaultChecked={ticked.has(p.id)} className="size-5 shrink-0 accent-brand" data-testid="extra-person" />
                        <span className="min-w-0 break-words text-body text-ink">{p.name ?? ta("noName", { tail: p.tail })}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            </>
          )}
          <fieldset>
            <legend className="mb-2 text-body font-semibold text-ink">{t("whichDay")}</legend>
            {shown.length === 0 ? (
              <p className="text-body text-ink-3" data-testid="extra-no-days">{t("noDays")}</p>
            ) : (
              <div className="flex flex-wrap gap-2" data-testid="extra-days">
                {shown.map((d) => (
                  <label key={d} className={chip} data-testid="extra-day">
                    <input type="radio" name="date" value={d} defaultChecked={d === wanted} required className="sr-only" />
                    {dayLabel(d)}
                  </label>
                ))}
              </div>
            )}
            {second && shown.some((d) => classesOn(d) > 0) && <p className="mt-2 text-small text-ink-3" data-testid="extra-second-hint">{t("secondHint")}</p>}
            {more ? (
              <>
                {shown.length > 0 && <p className="mt-2 text-small text-ink-3">{t("anotherHint")}</p>}
                <DateField id="extra-later" name="later" label={t("laterDate")} labelClassName="mt-3 block text-small font-semibold text-ink-2" quick={false} min={addDays(last, 1)} max={farthest} defaultValue={laterWanted} data-testid="extra-later" />
                <p className="mt-1 text-small text-ink-3">{t("laterHint", { date: dayDate(farthest, locale) })}</p>
              </>
            ) : (
              <Link
                href={`/host/today/extra?batch=${picked.id}&more=1`}
                prefetch={false}
                className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4"
                data-testid="extra-another"
              >
                {t("anotherDay")}
              </Link>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-body font-semibold text-ink">{t("time")}</legend>
            <p className="mb-2 text-small text-ink-3">{t("usually", { time: timeRange(picked.start_time, picked.end_time) })}</p>
            <div className="time-pair">
              <div>
                <label htmlFor="extra-from" className="mb-1 block text-small font-semibold text-ink-2">{tr("fromLabel")}</label>
                <select id="extra-from" name="start" defaultValue={start} className={input} data-testid="extra-from">
                  {times.map((o) => (
                    <option key={o} value={o}>{timeRange(o)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="extra-to" className="mb-1 block text-small font-semibold text-ink-2">{tr("toLabel")}</label>
                <select id="extra-to" name="end" defaultValue={end} className={input} data-testid="extra-to">
                  {times.map((o) => (
                    <option key={o} value={o}>{timeRange(o)}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          {problem && (
            <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card" data-testid="extra-problem">
              {problem === "taken" || problem === "full" ? t(`problem.${problem}`, { date: q.d && ISO_DAY.test(q.d) ? dayDate(q.d, locale) : "" }) : t(`problem.${problem}`)}
            </p>
          )}
          <SaveButton label={t("save")} busy={tr("saving")} disabled={shown.length === 0 && !more} />
        </form>
        <Link
          href={`/host/batches/${picked.id}/edit?day=${weekday(today)}`}
          prefetch={false}
          className={cn("pressable inline-flex min-h-11 items-center text-small font-semibold text-ink-2 underline underline-offset-4")}
          data-testid="extra-every-week"
        >
          {tt("everyWeekInstead", { day: weekdayName(today, locale) })}
        </Link>
      </main>
    </>
  );
}
