"use server";

import { revalidatePath } from "next/cache";
import { loadAccountFresh } from "@/lib/auth/account";
import { allow } from "@/lib/auth/phone-guard";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { flatNo, isMethod } from "@/lib/verification/rules";

export type StartResult =
  | { ok: true; requestId: string; uploadUrl: string }
  | { ok: false; problem: "signed_out" | "bad_flat" | "bad_input" | "already" | "busy" | "failed" };

/**
 * Step 1 of 2: reserve a path for this person's file and return a one-time upload link.
 * The browser sends the file straight to private storage with it (never through our server).
 */
export async function flatCheckStart(input: { tower: string; number: string; method: string; kind: string }): Promise<StartResult> {
  try {
    const account = await loadAccountFresh();
    if (!account) return { ok: false, problem: "signed_out" };
    const flat = flatNo(String(input.tower ?? ""), String(input.number ?? ""));
    if (!flat) return { ok: false, problem: "bad_flat" };
    if (!isMethod(input.method) || (input.kind !== "image" && input.kind !== "pdf")) return { ok: false, problem: "bad_input" };
    const scale = isLocalSupabase(supabaseConfig()?.url) ? 100 : 1;
    if (!(await allow("verify_start", `user:${account.session.userId}`, 10 * scale, 3600))) return { ok: false, problem: "busy" };

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("verify_flat_start", { p_flat_no: flat, p_method: input.method, p_file_kind: input.kind });
    if (error) return { ok: false, problem: error.code === "23505" ? "already" : error.code === "22023" ? "bad_flat" : "failed" };
    const row = (Array.isArray(data) ? data[0] : data) as { request_id: string; file_path: string } | undefined;
    if (!row) return { ok: false, problem: "failed" };
    const link = await new SupabaseStorageAdapter(supabase).signedUploadUrl("verification", row.file_path);
    if (!link.ok) return { ok: false, problem: "failed" };
    return { ok: true, requestId: row.request_id, uploadUrl: link.url };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** Step 2 of 2: the file arrived → "Being checked". The database checks the file really exists. */
export async function flatCheckSubmit(requestId: string): Promise<{ ok: boolean }> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return { ok: false };
    const supabase = await createSupabaseServer();
    const { error } = await supabase.rpc("verify_flat_submit", { p_request: requestId });
    if (error) return { ok: false };
    revalidatePath("/profile");
    revalidatePath("/profile/flat");
    revalidatePath("/host");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
