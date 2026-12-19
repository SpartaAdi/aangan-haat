"use server";

import { redirect } from "next/navigation";
import { isPageCode } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

const REASONS = new Set(["child_safety", "misleading", "food_safety", "other"]);

/**
 * S12a Part 6: one report per person per page. The database checks the caller, scrubs the note (S9 scrubber),
 * pauses the page at once for a child-safety report (unless Aditya is holding auto-pause for this page, Q4)
 * and never tells the host who reported.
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
  const ref = out.ref ? `&ref=${out.ref}` : "";
  if (out.result === "ok") redirect(`${back}?r=${out.paused ? "sentPaused" : "sent"}${ref}`);
  redirect(`${back}?r=${["already", "limit", "own", "gone"].includes(out.result) ? out.result : "failed"}${ref}`);
}
