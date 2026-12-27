"use server";

import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import type { ParentFees } from "@/lib/fees/format";
import { feeItems, type FeeItem } from "@/lib/fees/parent";
import { createSupabaseServer } from "@/lib/supabase/server";

export type PayInfo = { state: "due"; item: FeeItem; host: string | null } | { state: "done" } | { state: "failed" };

/**
 * R3b · one month's fee for the Pay sheet, read on the tap: the host's UPI ID is never part of Home. my_fees() answers
 * only for the caller's own confirmed child. "done" = paid, waived or told meanwhile (another phone, or the host).
 */
export async function payInfo(enrollment: string, period: string): Promise<PayInfo> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(enrollment) || !/^\d{4}-\d{2}-01$/.test(period)) return { state: "failed" };
    const s = await createSupabaseServer();
    // The account is asked for beside the rest, not before it: each read checks by itself whose child it is.
    const [account, fees, mine, t, tr, tp, locale] = await Promise.all([
      accountOrGuest(),
      s.rpc("my_fees", { p_enrollment: enrollment }),
      s.rpc("my_classes"),
      getTranslations("fees"),
      getTranslations("roster"),
      getTranslations("feePause"),
      getLocale() as Promise<Locale>,
    ]);
    const c = ((mine.data ?? []) as { enrollment_id: string; batch_name: string; business_name: string; child_first_name: string | null }[]).find((x) => x.enrollment_id === enrollment);
    if (!account || fees.error || !fees.data || !c) return { state: "failed" };
    const data = fees.data as ParentFees;
    const item = feeItems(data, { batch: c.batch_name, page: c.business_name, child: c.child_first_name }, locale, { fees: t, roster: tr, pause: tp }).find((i) => i.period === period);
    return item && item.status === "due" && !item.said ? { state: "due", item, host: data.host_first_name } : { state: "done" };
  } catch {
    return { state: "failed" };
  }
}
