"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { isPageCode } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * S11a Part F · Follow / Unfollow a kitchen (signed-in residents; one tap, from the page or from Profile). Only the
 * follower ever sees the row; the seller gets a number. Alerts follow the person's own alerts choice.
 */
export async function setFollow(form: FormData): Promise<void> {
  const business = String(form.get("business") ?? "");
  const code = String(form.get("code") ?? "");
  const on = form.get("on") === "1";
  const fromProfile = form.get("from") === "profile";
  const backTo = fromProfile ? "/profile" : isPageCode(code) ? `/p/${code}` : "/";
  if (!(await accountOrGuest())) redirect(`/signin?next=${encodeURIComponent(backTo)}`);
  if (UUID.test(business)) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.rpc("follow_set", { p_business: business, p_on: on });
    if (error) redirect(`${backTo}?fe=1`);
  }
  revalidatePath(backTo);
  redirect(fromProfile ? "/profile" : `${backTo}?f=${on ? "on" : "off"}`);
}
