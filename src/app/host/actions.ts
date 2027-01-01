"use server";

import { revalidatePath } from "next/cache";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { loadAccountFresh } from "@/lib/auth/account";
import { loadMyPage, loadMyPages } from "@/lib/host/load";
import { runPhotoWork } from "@/lib/host/photo-files";
import { contentProblem, contentRefused, type ContentProblem } from "@/lib/host/content";
import { BIO_MAX, BIO_MIN, hostStateKeysFor, type HostAnswers } from "@/lib/host/rules";
import { cleanTimings, EN_LABELS, timingsLine, timingsValid, type Timings } from "@/lib/host/timings";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

function refresh(code?: string) {
  revalidatePath("/host", "layout");
  if (code) revalidatePath(`/p/${code}`, "layout");
}

/** Moves / deletes the photo's files now (secret key, after the database allowed it). Leftovers: nightly job. */
async function photoFilesNow(photoId: string) {
  try {
    const db = createSupabaseAdmin();
    await runPhotoWork(db, new SupabaseStorageAdapter(db), photoId);
  } catch {
    // The nightly job finishes it.
  }
}

type PhotoStartProblem = "six" | "same" | "same_rejected" | "busy" | "paused" | "failed";
export type PhotoStart =
  | { ok: true; photoId: string; largeUrl: string; smallUrl: string }
  | { ok: false; problem: "signed_out" | "six" | "same" | "same_rejected" | "busy" | "paused" | "failed" };

/**
 * Step 1 of 2: reserve two paths (large + small) in the private review bucket, return one-time upload links.
 * R4a: `pageId` names the page the photo was picked for (the database takes it only from that page's owner).
 */
export async function photoStart(hash: string, pageId: string): Promise<PhotoStart> {
  try {
    if (!/^[0-9a-f]{64}$/.test(hash) || !UUID.test(pageId)) return { ok: false, problem: "failed" };
    const account = await loadAccountFresh();
    if (!account) return { ok: false, problem: "signed_out" };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("photo_start", { p_business: pageId, p_hash: hash });
    if (error) {
      const byCode: Record<string, PhotoStartProblem> = { "23514": "six", P0005: "same", P0006: "same_rejected", "54000": "busy", "55000": "paused" };
      return { ok: false, problem: byCode[error.code] ?? "failed" };
    }
    const row = (Array.isArray(data) ? data[0] : data) as { photo_id: string; large_path: string; small_path: string } | undefined;
    if (!row) return { ok: false, problem: "failed" };
    const storage = new SupabaseStorageAdapter(supabase);
    const [large, small] = await Promise.all([storage.signedUploadUrl("photo-review", row.large_path), storage.signedUploadUrl("photo-review", row.small_path)]);
    if (!large.ok || !small.ok) return { ok: false, problem: "failed" };
    return { ok: true, photoId: row.photo_id, largeUrl: large.url, smallUrl: small.url };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** Step 2 of 2: both files arrived. Pre review → "Being checked"; post review → live (files moved now). */
export async function photoSubmit(photoId: string, width: number, height: number): Promise<{ ok: boolean; status?: "pending" | "live" }> {
  try {
    if (!UUID.test(photoId)) return { ok: false };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("photo_submit", { p_photo: photoId, p_width: Math.round(width), p_height: Math.round(height) });
    if (error) return { ok: false };
    const status = data === "live" ? "live" : "pending";
    if (status === "live") await photoFilesNow(photoId);
    refresh();
    return { ok: true, status };
  } catch {
    return { ok: false };
  }
}

export async function photoRemove(photoId: string): Promise<{ ok: boolean; problem?: "keep_two" }> {
  try {
    if (!UUID.test(photoId)) return { ok: false };
    const supabase = await createSupabaseServer();
    const { error } = await supabase.rpc("photo_remove", { p_photo: photoId });
    if (error) return { ok: false, problem: error.code === "23514" ? "keep_two" : undefined };
    await photoFilesNow(photoId);
    const page = await loadMyPage(supabase);
    refresh(page?.page_code);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Saves the new order (ids top to bottom). The first photo is the cover. */
export async function photoReorder(ids: string[]): Promise<{ ok: boolean }> {
  try {
    if (!Array.isArray(ids) || ids.length > 12 || !ids.every((i) => UUID.test(i))) return { ok: false };
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return { ok: false };
    const { error } = await supabase.rpc("photo_reorder", { p_business: page.id, p_ids: ids });
    if (error) return { ok: false };
    refresh(page.page_code);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

type Refused = { ok: false; problem: "content"; content: ContentProblem };
type SaveResult = { ok: true } | { ok: false; problem: "short" | "long" | "empty" | "failed" } | Refused;

export async function saveBio(text: string): Promise<SaveResult> {
  const bio = String(text ?? "").replace(/\s+\n/g, "\n").trim();
  if (bio.length < BIO_MIN) return { ok: false, problem: "short" };
  if (bio.length > BIO_MAX) return { ok: false, problem: "long" };
  return updatePage({ bio });
}

/**
 * F2 (A22) · the page's name, from the pencil on the sign. The same road as About you: the word check here, the same
 * check in the database, and there a line in the audit log when the page has been published (`business_renamed_log`).
 * The page's address is its code, so her link and printed QR code open the page as before.
 */
export async function saveName(text: string): Promise<SaveResult> {
  const name = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!name) return { ok: false, problem: "empty" };
  if (name.length > 60) return { ok: false, problem: "long" };
  return updatePage({ name });
}

/** "When": days / time / appointment / message + short note. English line saved for admin + fallback. */
export async function saveTimings(input: Timings): Promise<SaveResult> {
  try {
    const t = cleanTimings({
      mode: input?.mode,
      days: Array.isArray(input?.days) ? input.days.map(Number) : [],
      start: typeof input?.start === "string" ? input.start : undefined,
      end: typeof input?.end === "string" ? input.end : undefined,
      note: typeof input?.note === "string" ? input.note : undefined,
    });
    if (!timingsValid(t)) return { ok: false, problem: "empty" };
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return { ok: false, problem: "failed" };
    const bad = contentProblem(page.type, t.note);
    if (bad) return { ok: false, problem: "content", content: bad };
    const { error } = await supabase.rpc("timings_save", { p_business: page.id, p_timings: t, p_line: timingsLine(t, EN_LABELS) });
    const refused = contentRefused(error);
    if (refused) return { ok: false, problem: "content", content: refused };
    if (error) return { ok: false, problem: error.code === "22023" ? "empty" : "failed" };
    refresh(page.page_code);
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

async function updatePage(fields: { bio?: string; name?: string }): Promise<SaveResult> {
  try {
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return { ok: false, problem: "failed" };
    const bad = contentProblem(page.type, fields.bio, fields.name);
    if (bad) return { ok: false, problem: "content", content: bad };
    const { error } = await supabase.from("business").update(fields).eq("id", page.id);
    const refused = contentRefused(error);
    if (refused) return { ok: false, problem: "content", content: refused };
    if (error) return { ok: false, problem: "failed" };
    refresh(page.page_code);
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** Yes / No for every item of the page's type (the database refuses anything incomplete). */
export async function saveHostAnswers(answers: Record<string, unknown>): Promise<{ ok: boolean; problem?: "incomplete" }> {
  try {
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return { ok: false };
    const clean: HostAnswers = {};
    for (const k of hostStateKeysFor(page.type)) {
      const v = answers?.[k];
      if (typeof v !== "boolean") return { ok: false, problem: "incomplete" };
      clean[k] = v;
    }
    const { error } = await supabase.rpc("host_answers_save", { p_business: page.id, p_answers: clean });
    if (error) return { ok: false, problem: error.code === "22023" ? "incomplete" : undefined };
    refresh(page.page_code);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** `id`: one of her pages (the "Go live" card names it); without it, the page in use. */
export async function publishPage(id?: string): Promise<{ ok: true } | { ok: false; problem: "not_ready" | "not_looked" | "paused" | "stopped" | "leaving" | "agreement" | "failed" } | Refused> {
  try {
    const supabase = await createSupabaseServer();
    const page = id === undefined ? await loadMyPage(supabase) : (await loadMyPages(supabase)).find((p) => p.id === id);
    if (!page) return { ok: false, problem: "failed" };
    const { error } = await supabase.rpc("business_publish", { p_business: page.id });
    const refused = contentRefused(error);
    if (refused) return { ok: false, problem: "content", content: contentProblem(page.type, page.name, page.category_other, page.bio, page.timings_note) ?? refused };
    // R4a: P0H02 = a page that was never live, and nobody has said yes to it yet.
    // S12b: P0H01 = the Host Agreement isn't ticked yet (the publish screen normally sends her there first).
    if (error) return { ok: false, problem: error.code === "23514" ? "not_ready" : error.hint === "stopped" || error.hint === "leaving" ? error.hint : error.code === "55000" ? "paused" : error.code === "P0H01" ? "agreement" : error.code === "P0H02" ? "not_looked" : "failed" };
    // No revalidate here: it would re-render this screen as "live" and swap out "You're live!" + Share.
    // /host and /p/* are rendered fresh on every visit anyway.
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function hidePage(): Promise<{ ok: boolean }> {
  try {
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return { ok: false };
    const { error } = await supabase.rpc("business_hide", { p_business: page.id });
    if (error) return { ok: false };
    refresh(page.page_code);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** S10c Q1: the one-time card on Your page. 'mine' = the tower of the host's confirmed flat; 'clubhouse'. */
export async function fixPageLocation(form: FormData): Promise<void> {
  const to = form.get("to");
  if (to !== "mine" && to !== "clubhouse") return;
  try {
    const supabase = await createSupabaseServer();
    const page = await loadMyPage(supabase);
    if (!page) return;
    const { error } = await supabase.rpc("host_page_location_fix", { p_business: page.id, p_to: to });
    if (!error) refresh(page.page_code);
  } catch {
    // The card stays; the host can tap again.
  }
}
