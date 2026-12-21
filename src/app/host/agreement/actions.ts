"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { safeNext } from "@/lib/auth/flow";
import { HOST_AGREEMENT_VERSION } from "@/lib/legal/config";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S12b Part 3 (Q3) · the one-time Host Agreement tick. The database logs the version and time
 * (host_agreement_acceptance) and writes audit_log; business_publish refuses a page until this row exists.
 */
export async function acceptHostAgreement(form: FormData): Promise<void> {
  const next = safeNext(form.get("next"), "/host");
  const back = `/host/agreement?next=${encodeURIComponent(next)}`;
  if (form.get("agree") !== "on") redirect(`${back}&e=tick`);
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/signin?as=host&next=${encodeURIComponent(back)}`);
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const { error } = await supabase.rpc("host_agreement_accept", { p_version: HOST_AGREEMENT_VERSION, p_locale: locale });
  if (error) redirect(`${back}&e=save`);
  revalidatePath("/host", "layout");
  redirect(next);
}
