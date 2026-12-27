import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";
import type { Account } from "@/lib/auth/account";
import { contentProblem, contentRefused } from "@/lib/host/content";
import { asksAudience, nameKind, type Category } from "./catalog";
import { isDraftComplete, type HostDraft } from "./draft";
import { SETUP_PATH, firstToSave, nextScreen, roadCode } from "./setup";

export type SetupState = {
  id: string;
  type: string;
  sent_at: string | null;
  page_ok_at: string | null;
  was_live: boolean;
  photos: number;
  photos_rejected: number;
  fssai_status: string;
  left: string[];
  checking: string[];
  ready: boolean;
  /** Another page of theirs is stopped for child safety, or the account is being deleted: nothing can go live. */
  block: "stopped" | "leaving" | null;
};

/** The person's own pages that neighbours can't see yet: what each still needs, and what waits for Aditya. */
export async function loadSetup(supabase: SupabaseClient): Promise<SetupState[]> {
  const { data, error } = await supabase.rpc("my_setup");
  return error || !Array.isArray(data) ? [] : (data as SetupState[]);
}

export const firstOf = (account: Pick<Account, "fullName"> | null) => (account?.fullName ?? "").trim().split(/\s+/)[0] || undefined;

/**
 * R4a · What the phone kept → the person's own page, with its first batch or item and the Host states lines, in one go
 * (host_setup_save). Sent twice it is saved once. `saved: false` = nothing was written and the draft must stay on the phone.
 * `guest`: they signed in on the way (it only counts their screens).
 */
export async function saveHostSetup(supabase: SupabaseClient, account: Account, draft: HostDraft, towerId: number | null, guest: boolean): Promise<{ saved: boolean; to: string }> {
  if (!isDraftComplete(draft)) return { saved: false, to: "/onboarding/host" };
  const [tc, tb] = await Promise.all([getTranslations("hostCategories"), getTranslations("host.basics")]);
  const name = draft.name.trim();
  const first = firstOf(account) ?? "";
  // Suggested before they signed in: now it gets their first name. Signed in, they saw it with their name already.
  const own = !draft.nameIsSuggested || !first || name.startsWith(`${first} `) || name.startsWith(`${first}'`);
  const style = draft.category === "other" ? draft.categoryOther.trim() : tc(draft.category as Category);
  const page = {
    id: draft.id,
    type: draft.type,
    category: draft.category,
    category_other: draft.category === "other" ? draft.categoryOther.trim() : null,
    name: own ? name : tb("ownedName", { first, page: name, kind: nameKind(draft) }).slice(0, 60),
    location_kind: draft.location,
    // S10c: a confirmed flat decides the tower of an "at home" page (the database refuses any other).
    tower_id: draft.location !== "tower" ? null : account.profile.flat_status === "verified" && account.profile.tower_id ? account.profile.tower_id : towerId,
    audience: asksAudience(draft.type) ? draft.audience : ["everyone"],
    answers: Object.keys(draft.answers).length ? draft.answers : null,
  };
  const one = firstToSave(draft.type, draft.first, style);
  let { data, error } = await supabase.rpc("host_setup_save", { p: { ...page, first: one } });
  if (error && one && !contentRefused(error) && !["P0005", "42501"].includes(error.code ?? "") && error.hint !== "type_fixed") {
    // The page is worth more than its first line: save it without, and "What's left" asks for that line again.
    ({ data, error } = await supabase.rpc("host_setup_save", { p: { ...page, first: null } }));
  }
  if (error) {
    // S6c: a 4th page is refused by the database (3 per person) → the page list says why.
    if (error.code === "P0005") return { saved: false, to: "/host/pages?full=1" };
    // S-AUDIT 2a: a word the page can't have: back to the screen with that word. A published page keeps its kind.
    if (contentRefused(error)) return { saved: false, to: `/onboarding/host?s=${contentProblem(draft.type, page.name) || contentProblem(draft.type, page.category_other) ? 2 : 3}` };
    if (error.hint === "type_fixed") return { saved: false, to: "/host/pages" };
    return { saved: false, to: "/onboarding/host?s=5" };
  }
  await supabase.from("profile").update({ last_mode: "host" }).eq("id", account.session.userId);
  if ((data as { page?: string } | null)?.page === "left") return { saved: true, to: "/host" };
  const state = (await loadSetup(supabase)).find((s) => s.id === draft.id);
  const left = state?.left ?? [];
  // Photos were asked a moment ago (picked, or "Later"): not again before "Check and send".
  return { saved: true, to: `${SETUP_PATH}?s=${nextScreen(left, ["photos"])}&r=${roadCode({ guest, flat: left.includes("flat") })}` };
}
