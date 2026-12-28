"use server";

import { getLocale, getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import type { Locale } from "@/i18n/config";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import { differsFromBatch, firstName, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { fillTemplate, shiftMonth, type FeeRow, type FeesMonth } from "@/lib/fees/format";
import { feeItems, hostFirstName } from "@/lib/fees/items";
import { loadFeatures, toolReason } from "@/lib/host/features";
import { loadMyPages, loadPageOfBatch } from "@/lib/host/load";
import { labelsFrom } from "@/lib/host/timings";
import { daysShort } from "@/lib/roster/batch-name";
import type { MoveChoice, MoveList, MoveResult, StudentCardData } from "@/lib/roster/card";
import { batchWhen, newTimesFrom, shortDate, type DayTimes, type TimesBefore } from "@/lib/roster/format";
import { loadBatches, loadBatch, loadRosterRow } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
const PERIOD = /^\d{4}-\d{2}-01$/;

/**
 * R2b · everything the student card shows, read when a name is tapped (Fees, Today, Students, a batch). `periods`: the
 * month of the line she tapped first, then months she has just marked on this card, so they don't vanish under her eyes.
 * Only her own student: the page is found among her pages, and every read checks the owner again.
 */
export async function loadCard(enrollment: string, periods: string[] = []): Promise<StudentCardData | null> {
  try {
    if (typeof enrollment !== "string" || !UUID.test(enrollment) || !Array.isArray(periods) || periods.length > 13 || !periods.every((p) => typeof p === "string" && PERIOD.test(p))) return null;
    const account = await accountOrGuest();
    if (!account) return null;
    const supabase = await createSupabaseServer();
    const [found, mine, features] = await Promise.all([loadRosterRow(supabase, enrollment), loadMyPages(supabase), loadFeatures()]);
    if (!found) return null;
    const today = indiaToday();
    const now = `${today.slice(0, 7)}-01`;
    // Which of her pages the batch is on. Another host's batch is on none of them.
    const of = (await Promise.all(mine.filter((p) => p.type === "class").map(async (page) => ({ page, batch: await loadBatch(supabase, page.id, found.batchId) })))).find((x) => x.batch);
    if (!of?.batch) return null;
    const { page, batch } = of;
    const main = periods[0] && periods[0] <= now ? periods[0] : now;
    const months = [...new Set([main, now, ...periods.filter((p) => p < now)])];
    const [row, loaded, before, marks, others, sibling, t, tw, ta, locale] = await Promise.all([
      found.row(page.id, batch.days),
      Promise.all(months.map((m) => supabase.rpc("fees_month", { p_business: page.id, p_month: m }))),
      supabase.rpc("fees_earlier", { p_business: page.id }),
      supabase.rpc("student_month", { p_enrollment: enrollment }),
      loadBatches(supabase, page.id),
      toolReason(features, "discounts", enrollment),
      getTranslations("card"),
      getTranslations("when"),
      getTranslations("attendance"),
      getLocale() as Promise<Locale>,
    ]);
    const upi = (loaded[0]?.data as FeesMonth | null)?.upi ?? null;
    const all = new Map<string, FeeRow & { period: string }>();
    loaded.forEach((x, i) => ((x.data as FeesMonth | null)?.rows ?? []).filter((r) => r.enrollment === enrollment).forEach((r) => all.set(r.id, { ...r, period: months[i]! })));
    ((before.data ?? []) as (FeeRow & { period: string })[]).filter((r) => r.enrollment === enrollment).forEach((r) => all.set(r.id, r));
    const rows = [...all.values()];
    const items = await feeItems(rows, { id: page.id, name: page.name, upi }, now, hostFirstName(account.profile.full_name));
    const at = rows.findIndex((r) => r.period === main);
    const r = at < 0 ? null : rows[at]!;
    const s = row.student;
    const parent = firstName(s.parent_name);
    const words = { days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") };
    return {
      row,
      batch: { id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band, days: batch.days },
      fee: at < 0 ? null : items[at]!,
      // Asked for: every month still open, and the ones she marked here a moment ago.
      others: items.filter((i, k) => k !== at && (i.state === "due" || i.state === "said" || (periods.includes(i.period!) && i.period !== main))).sort((a, b) => b.period!.localeCompare(a.period!)),
      marks: ((marks.data ?? []) as { date: string; status: string }[]).map((m) => {
        const here = m.status === "present";
        return { date: m.date, here, label: t(here ? "present" : "absent", { date: dayDate(m.date, locale) }) };
      }),
      // S13c: monthly fees only, while unpaid (the parent hasn't tapped "I've paid"); an existing pause stays editable.
      pause: r && r.cycle === "monthly" && r.status === "due" && r.parent_said_at === null && r.base > 0 && (features.on.pause_fee || r.pause) ? { href: `/host/fees/pause?e=${enrollment}&m=${main.slice(0, 7)}`, change: !!r.pause, isNew: !!features.tools.pause_fee?.fresh } : null,
      discounts: features.on.discounts,
      discountsNew: !!features.tools.discounts?.fresh,
      sibling: sibling ? { child: String(sibling.child), other: String(sibling.other) } : null,
      canMove: row.status !== "left" && others.some((b) => b.id !== batch.id),
      hello: parent ? fillTemplate(ta.raw("wa.greetName") as string, { parent }) : ta("wa.greet"),
      daysOnly: row.status !== "left" && differsFromBatch(row.days, batch.days) ? daysShort(row.days, words) : null,
      joined: dayMonth(row.joined_on, locale),
      left: row.left_on ? shortDate(row.left_on, locale) : null,
    };
  } catch {
    return null;
  }
}

/** The other batches of this student's page, with what a move would do to the fee, and the message that tells the parent. */
export async function loadMoves(enrollment: string): Promise<MoveList | null> {
  try {
    if (typeof enrollment !== "string" || !UUID.test(enrollment) || !(await accountOrGuest())) return null;
    const supabase = await createSupabaseServer();
    const [{ data, error }, waits, found, t, ta, tw, locale] = await Promise.all([
      supabase.rpc("student_move_to", { p_enrollment: enrollment }),
      // R3a: a batch whose new weekly time starts next Monday says from when (her own batches only: row rules).
      supabase.from("batch").select("id, start_time, end_time, times_before").not("times_before", "is", null),
      loadRosterRow(supabase, enrollment),
      getTranslations("move"),
      getTranslations("attendance"),
      getTranslations("when"),
      getLocale() as Promise<Locale>,
    ]);
    if (error || !found) return null;
    const s = found.student;
    const L = labelsFrom((k, v) => tw(k as never, v as never));
    const today = indiaToday();
    const fromOf = new Map(((waits.data ?? []) as { id: string; start_time: string; end_time: string; times_before: TimesBefore }[]).map((b) => [b.id, newTimesFrom(b, today)]));
    const parent = firstName(s.parent_name);
    const hello = parent ? fillTemplate(ta.raw("wa.greetName") as string, { parent }) : ta("wa.greet");
    type Raw = { id: string; name: string; days: number[]; start: string; end: string; day_times: DayTimes | null; live: number; capacity: number; fee: MoveChoice["fee"]; discount_goes: boolean };
    return {
      nextMonth: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${shiftMonth(`${indiaToday().slice(0, 7)}-01`, 1)}T00:00:00Z`)),
      choices: ((data ?? []) as Raw[]).map((b) => {
        const from = fromOf.get(b.id);
        const when = [batchWhen(b.days, b.start, b.end, L, b.day_times), from ? tw("fromDay", { date: dayDate(from, locale) }) : ""].filter(Boolean).join(" · ");
        const v = { hello, who: s.child_first_name ?? ta("wa.yourChild"), batch: b.name, when };
        return { id: b.id, name: b.name, when, live: b.live, capacity: b.capacity, fee: b.fee, discountGoes: b.discount_goes, tell: s.age_band === "adults" ? t("textYou", v) : t("text", v) };
      }),
    };
  } catch {
    return null;
  }
}

/**
 * Moves a student to another batch of the same page (Aditya, 25 Dec 2026): attendance and this month's fee stay with the
 * old batch, the new batch's fee starts on the 1st, the parent's yes stays. SQL student_move does it whole or not at all.
 */
export async function moveStudent(enrollment: string, batch: string, allowOver: boolean): Promise<MoveResult> {
  try {
    if (typeof enrollment !== "string" || typeof batch !== "string" || !UUID.test(enrollment) || !UUID.test(batch) || !(await accountOrGuest())) return { ok: false, problem: "failed" };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("student_move", { p_enrollment: enrollment, p_batch: batch, p_allow_over: allowOver === true });
    if (error) return { ok: false, problem: "failed" };
    const r = data as { ok: boolean; enrollment?: string; problem?: string; live?: number; capacity?: number };
    if (!r.ok) return r.problem === "over" ? { ok: false, problem: "over", live: r.live ?? 0, capacity: r.capacity ?? 0 } : { ok: false, problem: r.problem === "there" ? "there" : "failed" };
    for (const path of ["/host", "/host/today", "/host/students", "/host/fees", "/host/attendance"]) revalidatePath(path);
    revalidatePath("/host/batches/[id]", "page");
    // Seats left are on the public page.
    const page = await loadPageOfBatch(supabase, batch);
    if (page) revalidatePath(`/p/${page.page_code}`, "layout");
    return { ok: true, enrollment: r.enrollment! };
  } catch {
    return { ok: false, problem: "failed" };
  }
}
