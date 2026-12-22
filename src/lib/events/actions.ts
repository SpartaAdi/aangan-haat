"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";
import { ABOUT_MAX, eventPath, NAME_MAX, oneOf, RSVP_PROBLEMS, SAVE_PROBLEMS } from "./rules";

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
  };
  const { who, from, to, ...rest } = v;
  const { data, error } = await (await createSupabaseServer()).rpc("host_event_save", {
    p_business: page,
    p_event: event || null,
    p: { ...rest, age_band: who === "adults" ? "adults" : kids ? from : "", age_band_to: kids ? to : "" },
  });
  const r = data as { ok: boolean; problem?: string; taken?: number; id?: string; changed?: boolean } | null;
  if (error || !r?.ok) {
    if (error?.code === "55000" || error?.code === "42501") redirect("/host/events");
    const q = new URLSearchParams({ ...v, p: page, e: (!error && oneOf(SAVE_PROBLEMS, r?.problem)) || "failed", ...(r?.taken ? { taken: String(Number(r.taken)) } : {}) });
    redirect(`/host/events/${event ? `${event}/edit` : "new"}?${q}`);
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
