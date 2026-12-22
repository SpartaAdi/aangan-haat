import { NextResponse, type NextRequest } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { feesXlsx } from "@/lib/fees/export";
import { ledgerRow, monthName, monthStart, type FeeRow, type FeesMonth } from "@/lib/fees/format";
import { loadMyPages } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, private", "referrer-policy": "no-referrer" };

/** Only a form POST from this site (Origin must match). GET → 405, so no prefetch or link preview can fetch it. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new NextResponse(null, { status: 403, headers: NO_STORE });
  const account = await accountOrGuest().catch(() => null);
  if (!account) return new NextResponse(null, { status: 401, headers: NO_STORE });
  const form = await req.formData().catch(() => null);
  const month = monthStart(String(form?.get("m") ?? "")) ?? `${indiaToday().slice(0, 7)}-01`;
  const supabase = await createSupabaseServer();
  // S7c: every class page of this login in one file (same order as the Fees screen); one call = one download
  // against the daily limit. fees_export_all checks ownership and the month, and writes audit_log (count only).
  const pages = (await loadMyPages(supabase)).filter((p) => p.type === "class");
  if (!pages.length) return new NextResponse(null, { status: 404, headers: NO_STORE });
  const { data, error } = await supabase.rpc("fees_export_all", { p_month: month });
  if (error) return new NextResponse(null, { status: error.code === "54000" ? 429 : error.code === "22023" ? 400 : 500, headers: NO_STORE });
  const byId = new Map(((data ?? []) as (FeesMonth & { business: string })[]).map((d) => [d.business, d]));
  const several = pages.length > 1;
  const [t, tr, tp, locale] = await Promise.all([getTranslations("fees"), getTranslations("roster"), getTranslations("feePause"), getLocale() as Promise<Locale>]);
  const words = {
    off: tr("offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n: number, fee: string) => t("sessions", { n, fee }),
    paused: (from: string, to: string) => tp("paused", { dates: dateRange(from, to, locale) }),
  };
  // The Page column only when there is more than one class page: a single page's file looks as before.
  const head = {
    ...(several ? { page: t("exportHead.page") } : {}),
    batch: t("exportHead.batch"),
    child: t("exportHead.child"),
    parent: t("exportHead.parent"),
    phone: t("exportHead.phone"),
    fee: t("exportHead.fee"),
    amount: t("exportHead.amount"),
    status: t("exportHead.status"),
  };
  const status = (r: FeeRow) => (r.status === "paid" && r.method ? t(`paidBy.${r.method}`) : t(`chip.${r.status === "due" && r.parent_said_at ? "said" : r.status}`));
  const rows = pages.flatMap((p) => (byId.get(p.id)?.rows ?? []).map((r) => ledgerRow(r, { locale, words, status, page: several ? p.name : undefined })));
  const file = await feesXlsx(`${monthName(month, locale)} · ${tr("exportWarning")}  ·  ${tr("exportWarningHi")}`, head, rows, ["phone"]);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-fees-${month.slice(0, 7)}.xlsx"`,
    },
  });
}
