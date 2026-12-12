"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAccountFresh } from "@/lib/auth/account";
import { termOf } from "@/lib/discovery/synonyms";
import { ONE_OFF, withQuery } from "@/lib/discovery/url";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Only our own screens may be returned to (the hidden "back" field is typed by nobody, but check it anyway). */
function backPath(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "/";
  return /^\/(?!\/)[\w\-/?=&%.~+,]*$/.test(s) && !s.startsWith("/signin") ? s : "/";
}

const withParam = (path: string, key: string, value: string, hash = "") => withQuery(path, { ...ONE_OFF, [key]: value }, hash);

/**
 * "What are you looking for?" → Send. Guests go through sign-in and land back with the text still in the box.
 * The term comes from the synonym map; the database scrubs the text (phones, emails, flats, names) before storing it,
 * allows 5 a day and keeps one row per text per day.
 */
export async function demandSend(form: FormData): Promise<void> {
  const text = String(form.get("text") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const back = backPath(form.get("back"));
  if (!text) redirect(withParam(back, "asked", "empty", "#ask"));
  const account = await loadAccountFresh().catch(() => null);
  if (!account) redirect(`/signin?next=${encodeURIComponent(withParam(back, "ask", text, "#ask"))}`);
  let result = "error";
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("demand_add", { p_text: text, p_term: termOf(text) ?? "" });
    if (!error && typeof data === "string") result = data;
  } catch {
    // shown as "Couldn't send. Try again."
  }
  redirect(withParam(back, "asked", result === "ok" ? "1" : result === "limit" ? "limit" : "error", "#ask"));
}

/**
 * The Save heart (a plain form: no JS on Home). Guests go through sign-in to /saved?add=<code>, which saves it.
 * Signed in: toggles, then back to the same screen (?sv=1 once, for the listing_saved count).
 */
export async function saveToggle(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  const code = String(form.get("code") ?? "");
  const back = backPath(form.get("back"));
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[a-z0-9]{6}$/.test(code)) redirect(back);
  const account = await loadAccountFresh().catch(() => null);
  if (!account) redirect(`/signin?next=${encodeURIComponent(`/saved?add=${code}`)}`);
  let saved = false;
  try {
    const supabase = await createSupabaseServer();
    const { data } = await supabase.rpc("save_toggle", { p_business: id });
    saved = data === true;
  } catch {
    // The heart simply shows the state the database has.
  }
  // The screen to go back to may be the one already open (same address): make the router fetch it fresh, so the
  // heart (or the "No longer taking students" row) shows what the database now has.
  revalidatePath(back.split("?")[0]!);
  redirect(saved ? withParam(back, "sv", "1", `#c-${code}`) : withQuery(back, ONE_OFF, `#c-${code}`));
}
