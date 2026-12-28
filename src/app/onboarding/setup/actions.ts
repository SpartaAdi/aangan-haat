"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { cleanFssai, DECLARATION_VERSION } from "@/lib/food/rules";
import { contentProblem, contentRefused, type ContentProblem } from "@/lib/host/content";
import { PAGE_COOKIE } from "@/lib/host/load";
import { BIO_MAX, BIO_MIN, hostStateKeysFor, type HostAnswers } from "@/lib/host/rules";
import { cleanTimings, EN_LABELS, timingsLine, timingsValid, type Timings } from "@/lib/host/timings";
import type { BusinessType, Category } from "@/lib/onboarding/catalog";
import { parseHostDraft, readyToSave } from "@/lib/onboarding/draft";
import { saveHostSetup } from "@/lib/onboarding/save";
import { firstToSave, parseFirst } from "@/lib/onboarding/setup";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * R4a · The steps of set-up after the page's words are complete. Each one names its page; the database takes it only from
 * that page's owner (row rules, private.my_business) and checks every value again.
 */
const UUID = /^[0-9a-f-]{36}$/i;
const YEAR = 60 * 60 * 24 * 365;
type Done = { ok: true };
type Fail = { ok: false; problem: "failed" } | { ok: false; problem: "content"; content: ContentProblem };

/** The page every host screen works on from now. */
async function choosePageCookie(id: string) {
  const h = await headers();
  const secure = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  (await cookies()).set(PAGE_COOKIE, id, { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: YEAR });
}

/** "Next" on the last screen before sign-in, for someone who is signed in already. `saved: false` = the phone keeps it. */
export async function saveSetup(kept: unknown): Promise<{ saved: boolean; to: string }> {
  const account = await accountOrGuest();
  const draft = parseHostDraft(kept);
  if (!draft || !readyToSave(draft)) return { saved: false, to: "/onboarding/host" };
  if (!account) return { saved: false, to: "/signin?as=host&next=/onboarding/setup" };
  const supabase = await createSupabaseServer();
  const tower = draft.tower ? ((await supabase.from("tower").select("id").eq("code", draft.tower).maybeSingle()).data as { id: number } | null) : null;
  const r = await saveHostSetup(supabase, account, draft, tower?.id ?? null, false);
  if (r.saved) {
    await choosePageCookie(draft.id);
    revalidatePath("/host", "layout");
  }
  return r;
}

type OwnPage = { id: string; type: BusinessType; category: string; category_other: string | null; name: string; location_kind: string; tower_id: number | null; audience: string[] };
async function own(id: string) {
  if (!UUID.test(id) || !(await accountOrGuest())) return null;
  const supabase = await createSupabaseServer();
  const { data } = await supabase.from("business").select("id, type, category, category_other, name, location_kind, tower_id, audience").eq("id", id).maybeSingle();
  return data ? { supabase, page: data as OwnPage } : null;
}

/** The first batch or item of a page that was begun before set-up asked for it. Tapped twice, saved once. */
export async function saveFirst(id: string, first: unknown): Promise<Done | Fail> {
  const me = await own(id);
  if (!me) return { ok: false, problem: "failed" };
  const { page, supabase } = me;
  const style = page.category === "other" ? (page.category_other ?? "") : (await getTranslations("hostCategories"))(page.category as Category);
  const one = firstToSave(page.type, parseFirst(first), style);
  if (!one) return { ok: false, problem: "failed" };
  const { error } = await supabase.rpc("host_setup_save", { p: { ...page, first: one } });
  return result(error, page.type, one.name as string);
}

export async function saveStates(id: string, answers: HostAnswers): Promise<Done | Fail> {
  const me = await own(id);
  if (!me) return { ok: false, problem: "failed" };
  const clean: HostAnswers = {};
  for (const k of hostStateKeysFor(me.page.type)) {
    const v = answers?.[k];
    if (typeof v !== "boolean") return { ok: false, problem: "failed" };
    clean[k] = v;
  }
  const { error } = await me.supabase.rpc("host_answers_save", { p_business: id, p_answers: clean });
  return result(error);
}

/** The FSSAI number and the declaration. `lines` = how many boxes stand ticked; only all of them count. */
export async function saveFood(id: string, number: string | null, lines: boolean[] | null): Promise<Done | Fail> {
  const me = await own(id);
  const no = number === null ? null : cleanFssai(number);
  if (!me || (number !== null && !no)) return { ok: false, problem: "failed" };
  const agreed = lines?.length === 6 && lines.every((x) => x === true);
  if (lines && !agreed) return { ok: false, problem: "failed" };
  if (no) {
    const { error } = await me.supabase.rpc("fssai_submit", { p_business: id, p_no: no });
    if (error) return result(error);
  }
  if (agreed) {
    const { error } = await me.supabase.rpc("food_declaration_accept", { p_business: id, p_version: DECLARATION_VERSION });
    if (error) return result(error);
  }
  return result(null);
}

export type SendResult = Done | Fail | { ok: false; problem: "bio" | "when" | "agreement" | "terms" | "stopped" | "leaving" } | { ok: false; problem: "missing"; left: string[] };

/**
 * "Send for checking". The words are saved first; then the database stores the Host Agreement tick (version and time) and
 * sends the page in one step, or does neither. `version` is the wording this screen showed.
 */
export async function sendPage(id: string, input: { bio: string; timings: Timings | null; /** null = ticked with an earlier page. */ version: string | null }): Promise<SendResult> {
  try {
    const me = await own(id);
    if (!me) return { ok: false, problem: "failed" };
    const { page, supabase } = me;
    const bio = String(input.bio ?? "").replace(/\s+\n/g, "\n").trim();
    if (bio.length < BIO_MIN || bio.length > BIO_MAX) return { ok: false, problem: "bio" };
    const bad = contentProblem(page.type, bio);
    if (bad) return { ok: false, problem: "content", content: bad };
    const wrote = await supabase.from("business").update({ bio }).eq("id", id);
    if (wrote.error) return result(wrote.error, page.type, bio);
    if (page.type !== "class" && input.timings) {
      const t = cleanTimings(input.timings);
      if (!timingsValid(t)) return { ok: false, problem: "when" };
      const note = contentProblem(page.type, t.note);
      if (note) return { ok: false, problem: "content", content: note };
      const { error } = await supabase.rpc("timings_save", { p_business: id, p_timings: t, p_line: timingsLine(t, EN_LABELS) });
      if (error) return result(error, page.type, t.note);
    }
    const { error } = await supabase.rpc("business_send", { p_business: id, p_agreement: input.version === null ? null : String(input.version), p_locale: (await getLocale()) === "hi" ? "hi" : "en" });
    if (error?.code === "P0H01") return { ok: false, problem: "agreement" };
    if (error?.code === "P0H03") return { ok: false, problem: "terms" };
    if (error?.code === "23514" && error.hint === "missing") return { ok: false, problem: "missing", left: (error.details ?? "").split(",").filter(Boolean) };
    if (error?.hint === "stopped" || error?.hint === "leaving") return { ok: false, problem: error.hint };
    if (error) return result(error, page.type, page.name, page.category_other);
    await choosePageCookie(id);
    return result(null);
  } catch {
    return { ok: false, problem: "failed" };
  }
}

type DbError = { code?: string; hint?: string | null; details?: string | null } | null;
function result(error: DbError, type?: string, ...texts: (string | null | undefined)[]): Done | Fail {
  const refused = contentRefused(error);
  if (refused) return { ok: false, problem: "content", content: contentProblem(type, ...texts) ?? refused };
  if (error) return { ok: false, problem: "failed" };
  revalidatePath("/host", "layout");
  return { ok: true };
}
