"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { addDays, indiaToday, isIsoDate, type IsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPages } from "@/lib/host/load";
import { labelsFrom } from "@/lib/host/timings";
import { AHEAD_DAYS, holidayProblem, MESSAGE_MAX } from "@/lib/message/compose";
import { isSay, KIND, nextMonday, readyText, type ReadyFacts, type Say, type Times } from "@/lib/message/ready";
import { pushMessageLater, pushTrialChangesLater } from "@/lib/push/send";
import { batchWhen, timeOnDate, type DayTimes } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { trialsWaiting } from "@/lib/trials/waiting";
import { BATCH_COLS, type BatchRow } from "./load";

/**
 * Redesign R2b (part 2) · one step for Message, Change time and Extra class: change the class and tell its parents.
 * The database does both or neither (class_tell). The same tap twice, or again after a lost connection, has the same key
 * and comes back with the same answer. A plain form post, so it also works before the page's code has loaded.
 */
const UUID = /^[0-9a-f-]{36}$/i;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export type TellProblem =
  | "text" | "long" | "who" | "nobody" | "busy" | "failed" | "gone"
  | "order" | "past" | "longHoliday" | "far"
  | "range" | "notClassDay" | "marked" | "times" | "pickTime" | "same"
  | "taken" | "overlap" | "full" | "pick" | "noDay" | "pickDay";
export type Tell =
  | null
  /** `kept` (only before the page's code has loaded): her words and choices come back in the answer, never in an address. */
  | { problem: TellProblem; date?: IsoDate; kept?: { say: string; batch: string; text: string } }
  /** The class is saved, but no parent got an alert. */
  | { saved: Say; why: "busy" | "nobody"; text: string; trials: number }
  | { go: string; kind: string; app: number; whatsapp: number };

/** One key per opened screen and content: a second identical tap is the first one again, other words are a new message. */
function keyOf(parts: unknown[]): string {
  const h = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function tell(_before: Tell, form: FormData): Promise<Tell> {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const say = get("say");
  const pageId = get("page");
  const words = get("text").trim();
  const js = get("js") === "1";
  const no = (problem: TellProblem, date?: IsoDate): Tell => ({ problem, date, ...(js ? {} : { kept: { say, batch: get("batch"), text: get("text") } }) });
  if (!isSay(say) || !UUID.test(pageId)) return no("failed");
  const all = get("batch") === "all" && (say === "own" || say === "hol");
  if (!all && !UUID.test(get("batch"))) return no("failed");
  if (words.length > MESSAGE_MAX) return no("long");
  if (say === "own" && !words) return no("text");

  let done: { go: string; kind: string; app: number; whatsapp: number } | null = null;
  try {
    const account = await accountOrGuest();
    if (!account) return no("failed");
    const supabase = await createSupabaseServer();
    // The page the screen showed, one of hers: "All my classes" never means another page's parents.
    const page = (await loadMyPages(supabase)).find((p) => p.id === pageId && p.type === "class");
    if (!page) return no("failed");
    const [t, tw, locale] = await Promise.all([getTranslations("message"), getTranslations("when"), getLocale() as Promise<Locale>]);
    let batch: BatchRow | null = null;
    if (!all) {
      const { data } = await supabase.from("batch").select(BATCH_COLS).eq("id", get("batch")).eq("business_id", page.id).eq("active", true).maybeSingle();
      batch = data as BatchRow | null;
      if (!batch) return no("gone");
    }

    const today = indiaToday();
    // "Another day" is a box of its own; filled in, it wins over the chips.
    const date = get("later") || get("date");
    const dated = say === "no" || say === "on" || say === "back" || say === "day" || say === "extra";
    if (dated && !date) return no("noDay");
    if (dated && (!isIsoDate(date) || date < today || date > addDays(today, AHEAD_DAYS))) return no("range", date);
    // A time chip is "18:00-19:00"; "Other time" leaves it empty and fills in From and To.
    const [cs, ce] = get("time").split("-");
    const time: Times = get("time") ? [cs ?? "", ce ?? ""] : [get("start"), get("end")];
    const timed = say === "day" || say === "week" || say === "extra";
    if (timed && !time[0]) return no("pickTime", date);
    if (timed && (!HHMM.test(time[0]) || !HHMM.test(time[1]) || time[1] <= time[0])) return no("times", date);

    const some = (say === "own" && (get("who") === "some" || get("who") === "one")) || (say === "extra" && get("who") === "some");
    const who = some ? [...new Set(form.getAll("person").map(String))].sort() : null;
    if (who && (!who.length || who.length > 200 || !who.every((e) => UUID.test(e)) || all)) return no(say === "extra" ? "pick" : "who", date);

    // What is saved, and what the ready message has to say about it.
    const facts: ReadyFacts = { batch: batch?.name ?? "", page: page.name, all, date };
    let step: Record<string, unknown> | null = null;
    if (batch && dated) facts.usual = timeOnDate(date, batch);
    if (say === "no" && batch) {
      const [change, extra, slots] = await Promise.all([
        supabase.from("batch_time_change").select("start_time, end_time").eq("batch_id", batch.id).eq("session_date", date).maybeSingle(),
        supabase.from("batch_extra_session").select("start_time, end_time").eq("batch_id", batch.id).eq("session_date", date).maybeSingle(),
        supabase.from("batch_extra_slot").select("start_time, end_time").eq("batch_id", batch.id).eq("session_date", date).eq("picked_only", false).order("start_time").limit(1),
      ]);
      const own = (extra.data ?? change.data) as { start_time: string; end_time: string } | null;
      if (own) facts.usual = [own.start_time, own.end_time];
      const still = (slots.data ?? [])[0] as { start_time: string; end_time: string } | undefined;
      facts.still = still ? [still.start_time, still.end_time] : null;
      step = { op: "cancel", date };
    } else if (say === "hol") {
      const [from, to] = [get("from"), get("to") || get("from")];
      if (!isIsoDate(from) || !isIsoDate(to)) return no("order");
      const p = holidayProblem(from, to, today);
      if (p) return no(p === "long" ? "longHoliday" : p);
      Object.assign(facts, { from, to });
      step = { op: "holiday", from, to };
    } else if (say === "on" || say === "back") {
      step = { op: say, date };
    } else if (say === "xoff" || say === "soff") {
      const { data } = UUID.test(get("id"))
        ? await supabase.from(say === "xoff" ? "batch_extra_session" : "batch_extra_slot").select("session_date, start_time, end_time").eq("id", get("id")).eq("batch_id", batch!.id).maybeSingle()
        : { data: null };
      const x = data as { session_date: string; start_time: string; end_time: string } | null;
      if (x) Object.assign(facts, { date: x.session_date, time: [x.start_time, x.end_time] });
      // Already gone: a second tap of the same screen has its key; anything else is told below.
      step = { op: say === "xoff" ? "extra_off" : "slot_off", id: get("id") };
    } else if (say === "day") {
      facts.time = time;
      step = { op: "time", date, start: time[0], end: time[1] };
    } else if (say === "week" && batch) {
      const from = nextMonday(today);
      const day = Number(get("day")) || null;
      if (day && !batch.days.includes(day)) return no("notClassDay");
      // Different times on different days: she says which day, or nothing changes.
      if (!day && batch.day_times) return no("pickDay");
      const soon = Object.fromEntries(batch.days.map((d) => [String(d), !day || d === day ? time : timeOnDate(addDays(from, d - 1), batch)])) as DayTimes;
      const touched = day ? [day] : batch.days;
      const L = labelsFrom((k, v) => tw(k as never, v as never));
      Object.assign(facts, { from, when: batchWhen(touched, time[0], time[1], L, soon), stays: touched.every((d) => timeOnDate(addDays(from, d - 8), batch).join() === time.join()) });
      step = { op: "weekly", start: time[0], end: time[1], ...(day ? { day } : {}) };
    } else if (say === "extra") {
      facts.time = time;
      step = { op: "extra", date, start: time[0], end: time[1], ...(who ? { slot: true } : {}) };
    }
    const body = words || (say === "own" ? "" : readyText(t, locale, say, facts));

    const p_key = keyOf([get("nonce"), account.profile.id, page.id, batch?.id ?? null, say, step, who, words]);
    const send = (p_do: Record<string, unknown> | null) =>
      supabase.rpc("class_tell", { p_key, p_business: page.id, p_batch: batch?.id ?? null, p_who: who, p_kind: KIND[say], p_body: body, p_do, p_own: say === "own" });
    let { data, error } = await send(step);
    // Extra times On: the day has a class already, so this is a second one.
    if (error?.code === "23505" && say === "extra" && get("second") === "1") ({ data, error } = await send({ ...step, slot: true }));
    if (error) {
      const m = error.message ?? "";
      if (error.code === "54000") return no(say === "extra" && /that day/.test(m) ? "full" : "busy", date);
      if (error.code === "23505") return no("taken", date);
      if (error.code === "23P01") return no("overlap", date);
      if (error.code === "55006") return no("marked", date);
      if (error.code === "42501" && (say === "xoff" || say === "soff")) return no("gone");
      if (/not a class day/.test(m)) return no("notClassDay", date);
      if (/nobody/.test(m)) return no("nobody");
      return no("failed", date);
    }
    const r = data as { ok: boolean; problem?: string; sent?: boolean; again?: boolean; why?: "busy" | "nobody"; days?: number; slots?: number | { start: string; end: string }[]; extra_removed?: boolean; kept?: { date: string; start: string; end: string }[]; removed?: boolean };
    if (!r.ok) return no(r.problem === "same" ? "same" : "failed");

    if (step && !r.again) pushTrialChangesLater(account.profile.id);
    if (step) {
      for (const path of ["/host", "/host/today", "/host/students"]) revalidatePath(path);
      for (const path of ["/host/batches", "/host/attendance", "/host/message", "/activities", `/p/${page.page_code}`]) revalidatePath(path, "layout");
    }
    const did: Say = r.removed ? "back" : r.extra_removed ? "xoff" : say;
    if (!r.sent) return { saved: say, why: r.why ?? "nobody", text: body, trials: await trialsWaiting(supabase, { did, page: page.id, batch: batch?.id ?? null, on: facts.date, from: facts.from, to: facts.to }) };
    if (!r.again) pushMessageLater(account.profile.id, p_key);
    revalidatePath("/updates");

    const q = new URLSearchParams({ m: p_key, did });
    if (facts.date) q.set("on", facts.date);
    if (facts.from) q.set("from", facts.from);
    if (say === "hol") {
      q.set("to", facts.to!);
      if (r.days !== undefined) q.set("days", String(r.days));
      if (typeof r.slots === "number" && r.slots > 0) q.set("slots", String(r.slots));
    }
    if (facts.still) q.set("still", facts.still.join("-"));
    const got = (await supabase.rpc("message_sent", { p_id: p_key })).data as { app?: number; whatsapp?: unknown[] } | null;
    done = { go: `/host/message/sent?${q.toString()}`, kind: KIND[say], app: got?.app ?? 0, whatsapp: got?.whatsapp?.length ?? 0 };
  } catch {
    return no("failed");
  }
  // With the page's code: the screen moves itself, and the button stays busy until it has. Without it: a redirect.
  if (js) return done;
  redirect(done.go);
}
