"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";
import { contentProblem } from "@/lib/host/content";
import { ABOUT_MAX, ENTRY_PROBLEMS, eventPath, NAME_MAX, oneOf, RESULTS, RSVP_PROBLEMS, SAVE_PROBLEMS } from "./rules";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => {
  revalidatePath("/activities");
  revalidatePath("/host/events", "layout");
};

/** Neighbour: Going (with how many) or Interested. Plain form posts; the result comes back in the address. */
export async function answerEvent(form: FormData): Promise<void> {
  const id = form.get("event");
  if (!isUuid(id)) redirect("/");
  const going = form.get("answer") === "going";
  const n = (k: string) => (/^[0-6]$/.test(str(form, k)) ? Number(str(form, k)) : 0);
  const { data, error } = await (await createSupabaseServer()).rpc("event_rsvp_set", {
    p_event: id,
    p_answer: going ? "going" : "interested",
    p_adults: going ? n("adults") : 0,
    p_children: going ? n("children") : 0,
  });
  const r = data as { ok: boolean; problem?: string; left?: number } | null;
  refresh();
  if (error || !r?.ok) redirect(`${eventPath(id)}?e=${(!error && oneOf(RSVP_PROBLEMS, r?.problem)) || "failed"}${r?.left ? `&left=${Number(r.left)}` : ""}`);
  redirect(`${eventPath(id)}?done=${going ? "going" : "interested"}`);
}

/** Neighbour: take the answer back (from the event, or from My activities). */
export async function cancelAnswer(form: FormData): Promise<void> {
  const id = form.get("event");
  const back = form.get("from") === "activities" ? "/activities" : isUuid(id) ? eventPath(id) : "/activities";
  let problem = "";
  if (isUuid(id)) {
    const { data, error } = await (await createSupabaseServer()).rpc("event_rsvp_cancel", { p_event: id });
    if (error) problem = "failed";
    else if (data === "started") problem = "started";
  }
  refresh();
  redirect(problem && back !== "/activities" ? `${back}?e=${problem}` : back);
}

/**
 * S13d2 · parent: enter one child in a competition. Never without the ticked box; the database checks it again, with
 * the wording version and language this person read. The child's name never goes into an address (so not into a log).
 */
export async function enterChild(form: FormData): Promise<void> {
  const id = form.get("event");
  if (!isUuid(id)) redirect("/");
  let said: string = "box";
  if (form.get("agree") === "1") {
    const { data, error } = await (await createSupabaseServer()).rpc("event_entry_add", {
      p_event: id,
      p_child: (str(form, "pick") || str(form, "child")).slice(0, 60),
      p_version: str(form, "version").slice(0, 20),
      p_locale: str(form, "locale") === "hi" ? "hi" : "en",
    });
    const r = data as { ok: boolean; problem?: string } | null;
    said = error || !r ? "failed" : r.ok ? "done" : (oneOf(ENTRY_PROBLEMS, r.problem) ?? "failed");
  }
  refresh();
  redirect(`${eventPath(id)}?entry=${said}#${said === "done" ? "entry" : "entry-problem"}`);
}

/** S13d2 · parent: take an entry back, from the event or from What you agreed to. Always works, whatever is Off. */
export async function takeBackEntry(form: FormData): Promise<void> {
  const entry = form.get("entry");
  const event = form.get("event");
  let ok = false;
  if (isUuid(entry)) {
    const { data, error } = await (await createSupabaseServer()).rpc("event_entry_remove", { p_entry: entry });
    ok = !error && data === true;
  }
  refresh();
  if (isUuid(event)) redirect(`${eventPath(event)}?entry=${ok ? "removed" : "failed"}#entry`);
  redirect(`/profile/consents?${ok ? "done=entry" : "e=1"}`);
}

/** S13d2 · host: took part, 1st, 2nd, 3rd for the whole list in one Save. An entry taken back meanwhile is skipped. */
export async function saveResults(form: FormData): Promise<void> {
  const id = form.get("event");
  if (!isUuid(id)) redirect("/host/events");
  const results: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (k.startsWith("r-") && isUuid(k.slice(2))) results[k.slice(2)] = oneOf(RESULTS, v) ?? "";
  const { data, error } = await (await createSupabaseServer()).rpc("host_event_results", { p_event: id, p_results: results });
  const r = data as { ok: boolean; changed?: boolean } | null;
  refresh();
  if (error?.code === "55000" || error?.code === "42501") redirect("/host/events");
  if (!error && r && !r.ok) redirect(`/host/events/${id}`); // cancelled, not started or past 90 days: her event says so
  redirect(`/host/events/${id}/results?${error || !r ? "e=failed" : r.changed ? "done=changed" : "done=1"}`);
}

/** Host: add or change an event. The database checks every rule; what she typed comes back with the problem. */
export async function saveEvent(form: FormData): Promise<void> {
  const page = form.get("page");
  const event = form.get("event");
  if (!isUuid(page) || (event && !isUuid(event))) redirect("/host/events");
  const kids = str(form, "who") === "kids";
  const v = {
    name: str(form, "name").slice(0, NAME_MAX),
    about: str(form, "about").replace(/\r\n/g, "\n").slice(0, ABOUT_MAX),
    kind: str(form, "kind").slice(0, 10),
    start_date: str(form, "start_date").slice(0, 10),
    end_date: str(form, "end_date").slice(0, 10),
    start_time: str(form, "start_time").slice(0, 5),
    end_time: str(form, "end_time").slice(0, 5),
    place: str(form, "place").slice(0, 10),
    who: str(form, "who").slice(0, 6),
    from: str(form, "from").slice(0, 6),
    to: str(form, "to").slice(0, 6),
    seats: str(form, "seats").slice(0, 6),
    price: str(form, "price").replace(/[₹,\s]/g, "").slice(0, 8),
    photo: isUuid(form.get("photo")) ? str(form, "photo") : "",
    comp: form.get("comp") === "1" ? "1" : "",
  };
  const { who, from, to, comp, ...rest } = v;
  // S13d2: sent only when the form offered the tick (switches On), so an Off switch never changes a competition.
  const competition = form.get("comp_shown") === "1" ? { competition: String(comp === "1" && kids && v.kind === "event") } : {};
  const again = (e: string, more: Record<string, string> = {}): never => redirect(`/host/events/${event ? `${event}/edit` : "new"}?${new URLSearchParams({ ...v, p: page, e, ...more })}`);
  if (contentProblem("event", v.name, v.about)) again("content");
  const { data, error } = await (await createSupabaseServer()).rpc("host_event_save", {
    p_business: page,
    p_event: event || null,
    p: { ...rest, ...competition, age_band: who === "adults" ? "adults" : kids ? from : "", age_band_to: kids ? to : "" },
  });
  const r = data as { ok: boolean; problem?: string; taken?: number; id?: string; changed?: boolean } | null;
  if (error || !r?.ok) {
    if (error?.code === "55000" || error?.code === "42501") redirect("/host/events");
    again((!error && oneOf(SAVE_PROBLEMS, r?.problem)) || "failed", r?.taken ? { taken: String(Number(r.taken)) } : {});
    return;
  }
  refresh();
  redirect(`/host/events/${r.id}?${r.changed ? "m=change" : "saved=1"}`);
}

/** Host: cancel (can't be undone), then the ready message. */
export async function cancelEvent(form: FormData): Promise<void> {
  const id = form.get("event");
  if (!isUuid(id)) redirect("/host/events");
  const { data, error } = await (await createSupabaseServer()).rpc("host_event_cancel", { p_event: id });
  refresh();
  redirect(`/host/events/${id}?${error || !(data as { ok: boolean } | null)?.ok ? "e=failed" : "m=cancel"}`);
}
