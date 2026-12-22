"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadAccountFresh } from "@/lib/auth/account";
import { loadMyProgress } from "@/lib/levels/load";
import { PROGRESS_CONSENT_VERSION, PROGRESS_SELF_VERSION, progressPath } from "@/lib/levels/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

/** S13b · plain forms (no browser code). The database decides whose yes counts; these only pass it on. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function progressAgree(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect("/activities");
  const here = progressPath(id);
  if (!(await loadAccountFresh().catch(() => null))) redirect(`/signin?next=${here}`);
  const self = form.get("self") === "1";
  if (!self && form.get("agree") !== "1") redirect(`${here}?e=box`);
  let ok = false;
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("progress_agree", {
      p_enrollment: id,
      p_version: self ? PROGRESS_SELF_VERSION : PROGRESS_CONSENT_VERSION,
      p_locale: (await getLocale()) === "hi" ? "hi" : "en",
    });
    ok = !error && data === true;
  } catch {
    // shown as "We couldn't save that"
  }
  revalidatePath(here);
  redirect(`${here}?${ok ? "done=yes" : "e=failed"}`);
}

/** Stop always works: from the progress screen or What you agreed to, whatever the switches or the class say. */
export async function progressStop(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  const list = form.get("from") === "consents";
  if (!UUID.test(id)) redirect("/profile/consents?e=1");
  if (!(await loadAccountFresh().catch(() => null))) redirect("/signin?next=/profile/consents");
  let ok = false;
  try {
    const { error } = await (await createSupabaseServer()).rpc("progress_stop", { p_enrollment: id });
    ok = !error; // false = nothing was kept any more: the same answer for the person
  } catch {
    // shown as "We couldn't save that"
  }
  revalidatePath(progressPath(id));
  if (!list && !ok) redirect(`${progressPath(id)}?e=failed`);
  // With nothing kept, the progress screen exists only while both switches are On and the child is in the class.
  if (list || !(await loadMyProgress(id))) redirect(`/profile/consents?${ok ? "done=progress" : "e=1"}`);
  redirect(`${progressPath(id)}?done=stopped`);
}
