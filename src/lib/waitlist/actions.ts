"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { CHILD_BANDS, childNameOk } from "@/lib/trials/rules";
import { isUuid, WAITLIST_CONSENT_VERSION, waitlistPath, type JoinProblem } from "./rules";

export type JoinState = { problem: JoinProblem | null };

/** Parent: Join the waitlist (a plain form post, so it works before any JavaScript loads). */
export async function joinWaitlist(_: JoinState, form: FormData): Promise<JoinState> {
  const batch = form.get("batch");
  if (!isUuid(batch)) return { problem: "gone" };
  const self = form.get("who") === "me";
  const child = String(form.get("child") ?? "").trim();
  const band = String(form.get("band") ?? "");
  if (!self) {
    if (!childNameOk(child)) return { problem: "child" };
    if (!(CHILD_BANDS as string[]).includes(band)) return { problem: "band" };
    if (form.get("consent") !== "1") return { problem: "consent" };
  }
  if (!(await accountOrGuest())) return { problem: "signed_out" };
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const { data, error } = await (await createSupabaseServer()).rpc("waitlist_join", {
    p_batch: batch,
    p_for_self: self,
    p_child: self ? null : child,
    p_band: self ? null : band,
    p_version: self ? null : WAITLIST_CONSENT_VERSION,
    p_locale: locale,
  });
  const r = data as { ok: boolean; problem?: JoinProblem } | null;
  if (error || !r) return { problem: "failed" };
  if (!r.ok) return { problem: r.problem ?? "failed" };
  revalidatePath("/activities");
  redirect(`${waitlistPath(batch)}?done=1`);
}

/** Parent: My activities › Leave the waitlist. */
export async function leaveWaitlist(form: FormData): Promise<void> {
  const id = form.get("id");
  if (isUuid(id)) await (await createSupabaseServer()).rpc("waitlist_leave", { p_id: id });
  revalidatePath("/activities");
  redirect("/activities");
}

/** Host: Offer seat · Enrol (over=1 = "Enrol anyway") · Remove. The result comes back in the address. */
export async function hostWaitlistAct(form: FormData): Promise<void> {
  const batch = form.get("batch");
  const id = form.get("id");
  const act = form.get("act");
  if (!isUuid(batch) || !isUuid(id)) redirect("/host/batches");
  const back = (q: string): never => redirect(`/host/batches/${batch}/waitlist?${q}`);
  const s = await createSupabaseServer();
  const { data, error } =
    act === "offer"
      ? await s.rpc("host_waitlist_offer", { p_id: id })
      : act === "enrol"
        ? await s.rpc("host_waitlist_enrol", { p_id: id, p_allow_over: form.get("over") === "1" })
        : await s.rpc("host_waitlist_remove", { p_id: id });
  const r = data as { ok: boolean; problem?: string; live?: number; capacity?: number } | null;
  if (error || !r) return back("e=failed");
  if (r.ok) {
    revalidatePath(`/host/batches/${batch}`);
    return back(act === "offer" ? `offered=${id}` : act === "enrol" ? "done=enrolled" : "done=removed");
  }
  if (r.problem === "over") return back(`over=${id}&live=${Number(r.live) || 0}&cap=${Number(r.capacity) || 0}`);
  return back(`e=${r.problem === "gone" || r.problem === "no_phone" ? r.problem : "failed"}`);
}
