"use server";

import { redirect } from "next/navigation";
import { isPageCode } from "@/lib/host/rules";
import { pushAdminsNow } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";

const REASONS = new Set(["child_safety", "misleading", "food_safety", "other"]);

/**
 * S12a Part 6: one report per person per page. The database checks the caller, scrubs the note (S9 scrubber),
 * pauses the page at once for a child-safety report (unless Aditya is holding auto-pause for this page, Q4)
 * and never tells the host who reported.
 * S12c: 2 child-safety reports a day per account (limit_child). A child-safety report that did not pause the page
 * (page or reporter on hold, or the page was already paused) reads "we'll check within 6 hours, during reply hours": never why.
 */
export async function sendReport(form: FormData): Promise<void> {
  const code = String(form.get("code") ?? "");
  if (!isPageCode(code)) redirect("/");
  const reason = String(form.get("reason") ?? "");
  const back = `/report/${code}`;
  if (!REASONS.has(reason)) redirect(`${back}?r=pick`);
  const note = String(form.get("note") ?? "").slice(0, 300);
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("page_report_open", { p_code: code, p_reason: reason, p_note: note });
  if (error || !data) redirect(`${back}?r=failed`);
  const out = data as { result: string; ref?: number; paused?: boolean };
  if (out.result === "ok") pushAdminsNow(`R-${out.ref}`);
  const ref = out.ref ? `&ref=${out.ref}` : "";
  if (out.result === "ok") redirect(`${back}?r=${out.paused ? "sentPaused" : reason === "child_safety" ? "sentChild" : "sent"}${ref}`);
  redirect(`${back}?r=${["already", "limit", "limit_child", "own", "gone"].includes(out.result) ? out.result : "failed"}${ref}`);
}
