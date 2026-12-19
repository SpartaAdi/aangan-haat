"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { updateChoice } from "@/app/signin/actions";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * S12a · "What you agreed to" → Take back (plain form posts, no browser code). The result comes back as ?done=1 or
 * ?e=1 on the same screen. Each take-back is a new consent row (granted = false); nothing is updated in place.
 */
export async function takeBackAlerts(): Promise<void> {
  if (!(await accountOrGuest())) redirect("/signin?next=/profile/consents");
  // The same path as Settings › Alerts › "Stop all alerts": alerts only go to people whose latest choice is on.
  const r = await updateChoice({ purpose: "alerts", granted: false });
  redirect(r.ok ? "/profile/consents?done=1" : "/profile/consents?e=1");
}

/** A child on a host's list (or in an open trial request): the database logs the choice and deletes the details (Q3). */
export async function takeBackChild(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect("/profile/consents?e=1");
  if (!(await accountOrGuest())) redirect("/signin?next=/profile/consents");
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const { data, error } = await (await createSupabaseServer()).rpc("child_data_withdraw", { p_subject: id, p_locale: locale });
  redirect(!error && (data === "ok" || data === "gone") ? "/profile/consents?done=1" : "/profile/consents?e=1");
}
