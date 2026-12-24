"use server";

import { revalidatePath } from "next/cache";
import { accountOrGuest } from "@/lib/auth/guard";
import { pushAdminsNow } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";

const KINDS = ["make_page", "fix_details", "other"] as const;
const CATEGORIES = ["listing", "payment", "safety", "privacy", "app", "other"] as const;

export type HelpResult = { ok: true } | { ok: false; problem: "too_many" | "failed" };
export type ComplaintResult = { ok: true; ref: string } | { ok: false; problem: "too_many" | "short" | "failed" };

/** "Ask Aangan for help" (hosts): one of three chips + an optional note → admin requests inbox. */
export async function askForHelp(kind: string, note: string): Promise<HelpResult> {
  if (!(KINDS as readonly string[]).includes(kind)) return { ok: false, problem: "failed" };
  if (!(await accountOrGuest())) return { ok: false, problem: "failed" };
  const { error } = await (await createSupabaseServer()).rpc("help_request_open", { p_kind: kind, p_note: String(note ?? "").trim().slice(0, 500) || null });
  if (error) return { ok: false, problem: error.code === "54000" ? "too_many" : "failed" };
  revalidatePath("/profile/help");
  return { ok: true };
}

/** "Raise a complaint": text + optional category → reference number. Acknowledge 24 h, resolve 15 days. */
export async function raiseComplaint(category: string, body: string): Promise<ComplaintResult> {
  const text = String(body ?? "").trim();
  if (text.length < 5) return { ok: false, problem: "short" };
  const cat = (CATEGORIES as readonly string[]).includes(category) ? category : null;
  if (!(await accountOrGuest())) return { ok: false, problem: "failed" };
  const { data, error } = await (await createSupabaseServer()).rpc("grievance_open", { p_category: cat, p_body: text.slice(0, 1000) });
  if (error) return { ok: false, problem: error.code === "54000" ? "too_many" : "failed" };
  revalidatePath("/profile/help");
  const ref = `G-${String(data).padStart(4, "0")}`;
  pushAdminsNow(ref);
  return { ok: true, ref };
}
