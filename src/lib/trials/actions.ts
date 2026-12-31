"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { loadAccountFresh } from "@/lib/auth/account";
import { hasRequiredConsent } from "@/lib/consent";
import { pushTrialLater } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";
import { contentProblem, contentRefused, type ContentProblem } from "@/lib/host/content";
import { CLASS_CONSENT_VERSION, TRIAL_CONSENT_VERSION } from "@/lib/consent/child-versions";
import { CHILD_BANDS, childNameOk, FULL_TRIAL_COOKIE, trialNoteOk, type MyTrial, type RequestProblem } from "./rules";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export type RequestInput = {
  batch: string;
  date: string;
  forSelf: boolean;
  child: string | null;
  band: string | null;
  consent: boolean;
  /** The language the consent sentence stood in when it was ticked. */
  locale: "en" | "hi";
  /** This page's code and the class's name, to recognise a request that is there already. */
  page?: string;
  batchName?: string;
};

/** `was`: this very request had been made before (its answer got lost, or a second tap). */
export type RequestResult = { ok: true; was?: true } | { ok: false; problem: RequestProblem };

/**
 * S10 · Request a free trial. The database checks the slot, seats, limits and the consent; this only passes it on.
 * R3a: only from someone who has agreed to the terms. The number alone can be confirmed before that (sign-up left half
 * way), and nothing about a child may reach us then.
 */
export async function requestTrial(input: RequestInput): Promise<RequestResult> {
  if (!UUID.test(input.batch) || !DATE.test(input.date)) return { ok: false, problem: "slot" };
  if (!input.forSelf) {
    if (!input.child || !childNameOk(input.child)) return { ok: false, problem: "child" };
    if (!input.band || !(CHILD_BANDS as string[]).includes(input.band)) return { ok: false, problem: "band" };
    if (!input.consent) return { ok: false, problem: "consent" };
  }
  const account = await loadAccountFresh().catch(() => null);
  if (!account?.fullName?.trim() || !hasRequiredConsent(account.consents)) return { ok: false, problem: "signed_out" };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("trial_request_create", {
    p_batch: input.batch,
    p_date: input.date,
    p_for_self: input.forSelf,
    p_child: input.forSelf ? null : input.child!.trim(),
    p_band: input.forSelf ? null : input.band,
    p_version: input.forSelf ? null : TRIAL_CONSENT_VERSION,
    p_locale: input.locale === "hi" ? "hi" : "en",
  });
  if (error || !data) return { ok: false, problem: "failed" };
  const r = data as { ok: boolean; id?: string; problem?: RequestProblem };
  if (r.problem === "already" && (await isThere(supabase, input))) return { ok: true, was: true };
  if (!r.ok || !r.id) return { ok: false, problem: r.problem ?? "failed" };
  pushTrialLater(account.profile.id, r.id);
  revalidatePath("/activities");
  return { ok: true };
}

/**
 * "Already" can mean this very request: sent, and the answer got lost on the way. Then the person sees "Request sent",
 * not an error. Same page, class, day and child, and still waiting for the host. Anything else stays "already".
 */
async function isThere(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, a: RequestInput): Promise<boolean> {
  const { data } = await supabase.rpc("my_trials");
  const child = a.child?.trim().toLowerCase();
  return ((data ?? []) as MyTrial[]).some(
    (m) => m.state === "requested" && m.code === a.page && m.batch === a.batchName && m.date === a.date && (a.forSelf ? m.for_self : m.child?.trim().toLowerCase() === child),
  );
}

export async function cancelTrial(id: string): Promise<{ ok: boolean }> {
  if (!UUID.test(id)) return { ok: false };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("trial_request_cancel", { p_id: id });
  if (error) return { ok: false };
  revalidatePath("/activities");
  return { ok: data === "cancelled" };
}

export type DecideResult = { ok: true; state?: string; enrollment?: string } | { ok: false; problem: string; live?: number; capacity?: number };

/** Host: Accept / Decline. */
export async function decideTrial(id: string, accept: boolean): Promise<DecideResult> {
  if (!UUID.test(id)) return { ok: false, problem: "gone" };
  const account = await loadAccountFresh().catch(() => null);
  if (!account) return { ok: false, problem: "failed" };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("host_trial_decide", { p_id: id, p_accept: accept });
  if (error || !data) return { ok: false, problem: "failed" };
  const r = data as { ok: boolean; state?: string; problem?: string };
  if (!r.ok) return { ok: false, problem: r.problem ?? "failed" };
  pushTrialLater(account.profile.id, id);
  // S-INFRA: no revalidatePath for the host's own screens. Redrawing them dropped this row (it leaves its group) a
  // moment after its "Accepted / Declined" note showed, so the host saw the row vanish. The row keeps its note; the
  // next visit to Today / Trial requests reads fresh data. Only the phone's Back shows the kept copy: the row remembers
  // its answer there (R5b, TrialRequests).
  return { ok: true, state: r.state };
}

/** Host, after the class: Enrol (→ active student, fees as usual) or Not this time (→ details deleted now). */
export async function finishTrial(id: string, enrol: boolean, allowOver = false): Promise<DecideResult> {
  if (!UUID.test(id)) return { ok: false, problem: "gone" };
  const supabase = await createSupabaseServer();
  const { data, error } = enrol
    ? await supabase.rpc("host_trial_enrol", { p_id: id, p_allow_over: allowOver })
    : await supabase.rpc("host_trial_close", { p_id: id });
  if (error || !data) return { ok: false, problem: "failed" };
  const r = data as { ok: boolean; enrollment?: string; problem?: string; live?: number; capacity?: number };
  if (!r.ok) {
    // S13c: "{batch} is full. Keep a waitlist?" may follow on Trial requests. Only this trial's id, 10 minutes; the
    // page decides (no database write, no browser code).
    if (r.problem === "over") (await cookies()).set(FULL_TRIAL_COOKIE, id, { path: "/host/trials", httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), maxAge: 600 });
    return { ok: false, problem: r.problem ?? "failed", live: r.live, capacity: r.capacity };
  }
  // S-INFRA: no revalidatePath here either (see decideTrial): the row keeps "Enrolled / Not this time" on screen.
  return { ok: true, enrollment: r.enrollment };
}

/** Your page: the "Free first class" switch + "What to bring" note. */
export async function saveTrialSetting(page: string, on: boolean, note: string): Promise<{ ok: boolean; problem?: string; content?: ContentProblem }> {
  if (!UUID.test(page)) return { ok: false, problem: "failed" };
  if (!trialNoteOk(note)) return { ok: false, problem: "note" };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("business_trial_set", { p_business: page, p_on: on, p_note: note.trim() || null });
  const refused = contentRefused(error);
  if (refused) return { ok: false, problem: "content", content: contentProblem("class", note) ?? refused };
  if (error || !data) return { ok: false, problem: "failed" };
  const r = data as { ok: boolean; problem?: string };
  revalidatePath("/host");
  return r.ok ? { ok: true } : { ok: false, problem: r.problem ?? "failed" };
}

/** The one-time "Please confirm what we keep" card (Confirm / Not now; logged either way, nothing deleted). `version` is
 * the one of the words on the screen: a page left open from before a change of words is refused, not saved as the new. */
export async function answerChildConsent(student: string, granted: boolean, version: string, locale: "en" | "hi"): Promise<{ ok: boolean }> {
  if (!UUID.test(student) || version !== CLASS_CONSENT_VERSION) return { ok: false };
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("consent_child_answer", {
    p_student: student,
    p_granted: granted,
    p_version: version,
    p_locale: locale === "hi" ? "hi" : "en",
  });
  if (error) return { ok: false };
  revalidatePath("/activities");
  return { ok: data === "ok" };
}
