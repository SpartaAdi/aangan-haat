import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { addDays, indiaToday, weekday, type IsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import { loadBatches } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { addExtraClass } from "../../batches/actions";
import { SaveButton } from "./SaveButton";

export const metadata = { title: "Extra class" };
export const dynamic = "force-dynamic";

type Q = { batch?: string; more?: string; err?: string; d?: string; s?: string; e?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const PROBLEMS = ["taken", "invalid", "times", "failed"] as const;
/** S10b's database rule: an extra class at most 60 days ahead. */
const EXTRA_MAX_DAYS = 60;
type Problem = (typeof PROBLEMS)[number];

const chip =
  "pressable inline-flex min-h-11 cursor-pointer items-center justify-center rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:checked]:text-brand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40";
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/** Save: a plain form post (works before any JS loads); on success, Message step 2 opens prefilled (Q2). */
async function save(form: FormData) {
  "use server";
  const batch = String(form.get("batch") ?? "");
  // S10d Part B: "A later date" (up to 60 days) wins over the chips when filled in.
  const later = String(form.get("later") ?? "");
  const date = ISO_DAY.test(later) ? later : String(form.get("date") ?? "");
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  const r = await addExtraClass(batch, date, start, end);
  if (!r.ok) {
    const back = new URLSearchParams({ batch, err: r.problem, d: date, s: start, e: end });
    if (form.get("more") === "1") back.set("more", "1");
    redirect(`/host/today/extra?${back.toString()}`);
  }
  redirect(`/host/message?${new URLSearchParams({ kind: "custom", extra: "1", batch, date, start, end }).toString()}`);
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
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  const [t, tt, tr, tc, locale, batches] = await Promise.all([
    getTranslations("extraClass"),
    getTranslations("today"),
    getTranslations("roster"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    loadBatches(supabase, page.id),
  ]);
  if (!batches.length) redirect("/host/batches/new");
  const today = indiaToday();
  const picked = batches.length === 1 ? batches[0]! : batches.find((b) => q.batch && UUID.test(q.batch) && b.id === q.batch);

  // Step 1 (several batches): pick one.
  if (!picked) {
    return (
      <>
        <TopBar title={t("title")} start={<BackLink href="/host/today" label={tc("back")} />} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          <h1 className="font-display text-h1 text-ink">{t("whichBatch")}</h1>
          <p className="text-body text-ink-2">{t("intro")}</p>
          <ul className="space-y-2" data-testid="extra-batches">
            {batches.map((b) => (
              <li key={b.id}>
                <Link href={`/host/today/extra?batch=${b.id}`} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="extra-batch">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-body-strong text-ink">{b.name}</span>
                    <span className="block break-words text-small text-ink-2">{timeRange(b.start_time, b.end_time)}</span>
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
  const [extrasRes, cancelsRes] = await Promise.all([
    supabase.from("batch_extra_session").select("session_date").eq("batch_id", picked.id).gte("session_date", today).lte("session_date", last),
    supabase.from("batch_cancel").select("session_date").eq("batch_id", picked.id).gte("session_date", today).lte("session_date", last),
  ]);
  const taken = new Set(((extrasRes.data ?? []) as { session_date: string }[]).map((r) => r.session_date));
  const cancelled = new Set(((cancelsRes.data ?? []) as { session_date: string }[]).map((r) => r.session_date));
  const free = (d: IsoDate) => !taken.has(d) && (!picked.days.includes(weekday(d)) || cancelled.has(d));
  const days: IsoDate[] = [];
  for (let d = today; d <= last; d = addDays(d, 1)) if (free(d)) days.push(d);
  const todayFree = free(today);
  const more = q.more === "1" || !todayFree;
  const shown = more ? days : days.filter((d) => d === today);
  const wanted = q.d && ISO_DAY.test(q.d) && days.includes(q.d) ? q.d : todayFree ? today : (days[0] ?? "");
  const laterWanted = q.d && ISO_DAY.test(q.d) && q.d > last && q.d <= farthest ? q.d : "";
  const start = q.s && HHMM.test(q.s) ? q.s : picked.start_time;
  const end = q.e && HHMM.test(q.e) ? q.e : picked.end_time;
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
        <form action={save} className="space-y-5" data-testid="extra-form">
          <input type="hidden" name="batch" value={picked.id} />
          {more && <input type="hidden" name="more" value="1" />}
          <fieldset>
            <legend className="mb-2 text-body font-semibold text-ink">{t("whichDay")}</legend>
            {shown.length === 0 ? (
              <p className="text-body text-ink-3" data-testid="extra-no-days">{t("noDays")}</p>
            ) : (
              <div className="flex flex-wrap gap-2" data-testid="extra-days">
                {shown.map((d) => (
                  <label key={d} className={chip} data-testid="extra-day">
                    <input type="radio" name="date" value={d} defaultChecked={d === wanted} required className="sr-only" />
                    {d === today ? t("todayChip", { date: dayDate(d, locale) }) : dayDate(d, locale)}
                  </label>
                ))}
              </div>
            )}
            {more ? (
              <>
                <p className="mt-2 text-small text-ink-3">{t("anotherHint")}</p>
                <label htmlFor="extra-later" className="mt-3 mb-1 block text-small font-semibold text-ink-2">{t("laterDate")}</label>
                <input
                  id="extra-later"
                  type="date"
                  name="later"
                  min={addDays(last, 1)}
                  max={farthest}
                  defaultValue={laterWanted}
                  className={input}
                  data-testid="extra-later"
                />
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
              {problem === "taken" ? t("problem.taken", { date: q.d && ISO_DAY.test(q.d) ? dayDate(q.d, locale) : "" }) : t(`problem.${problem}`)}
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
