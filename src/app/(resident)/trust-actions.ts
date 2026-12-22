"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAccountFresh } from "@/lib/auth/account";
import { isPageCode } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { point, ratePath } from "@/lib/trust/rules";

/** S13e · plain forms (no browser code). The database decides who may rate or recommend; these only pass it on. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const field = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function ratingSave(form: FormData): Promise<void> {
  const code = field(form, "code");
  if (!isPageCode(code)) redirect("/activities");
  const c = field(form, "c");
  const here = ratePath(code, UUID.test(c) ? c : null);
  const back = (key: string, value: string) => redirect(`${here}${here.includes("?") ? "&" : "?"}${key}=${value}`);
  if (!(await loadAccountFresh().catch(() => null))) redirect(`/signin?next=${encodeURIComponent(here)}`);
  const overall = point(form.get("overall"));
  if (!overall) back("e", "overall");
  let ok = false;
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("rating_save", {
      p_code: code,
      p_overall: overall,
      p_teaching: point(form.get("teaching")),
      p_behaviour: point(form.get("behaviour")),
      p_service: point(form.get("service")),
    });
    ok = !error && (data as { ok?: boolean } | null)?.ok === true;
  } catch {
    // shown as "We couldn't save that"
  }
  revalidatePath(ratePath(code));
  revalidatePath("/activities/[enrollment]", "page");
  if (ok) back("done", "1");
  back("e", "failed");
}

/** Remove works whatever the switch, the page or the class says. Back to "Your ratings and recommendations". */
export async function trustRemove(form: FormData): Promise<void> {
  const id = field(form, "id");
  const kind = field(form, "kind") === "rec" ? "rec" : "rating";
  if (!(await loadAccountFresh().catch(() => null))) redirect("/signin?next=/profile/ratings");
  let ok = false;
  if (UUID.test(id)) {
    try {
      const s = await createSupabaseServer();
      const { error } = kind === "rec" ? await s.rpc("recommend_set", { p_business: id, p_on: false }) : await s.rpc("rating_remove", { p_business: id });
      ok = !error;
    } catch {
      // shown as "We couldn't save that"
    }
  }
  revalidatePath("/profile/ratings");
  redirect(`/profile/ratings?${ok ? `done=${kind}` : "e=1"}`);
}

/** The Recommend button on a page: `on` is what the person asked for, so a double tap can't undo itself. */
export async function recommendSet(form: FormData): Promise<void> {
  const id = field(form, "id");
  const back = field(form, "back");
  const page = /^\/p\/[a-z0-9]{6}(\/[a-z0-9-]*)?$/.test(back) ? back : "/";
  if (UUID.test(id)) {
    try {
      await (await createSupabaseServer()).rpc("recommend_set", { p_business: id, p_on: field(form, "on") === "1" });
    } catch {
      // The button simply shows the state the database has.
    }
  }
  revalidatePath(page);
  redirect(`${page}#recommend`);
}
