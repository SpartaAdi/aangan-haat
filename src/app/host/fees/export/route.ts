import { NextResponse, type NextRequest } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { feesXlsx } from "@/lib/fees/export";
import { dueLine, monthName, monthStart, type FeesMonth } from "@/lib/fees/format";
import { loadMyPage } from "@/lib/host/load";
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
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") return new NextResponse(null, { status: 404, headers: NO_STORE });

  // fees_export checks ownership and the month, and writes audit_log (count only) before returning rows.
  const { data, error } = await supabase.rpc("fees_export", { p_business: page.id, p_month: month });
  if (error) return new NextResponse(null, { status: error.code === "54000" ? 429 : error.code === "22023" ? 400 : 500, headers: NO_STORE });
  const d = data as FeesMonth;
  const [t, tr, locale] = await Promise.all([getTranslations("fees"), getTranslations("roster"), getLocale() as Promise<Locale>]);
  const words = {
    off: tr("offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n: number, fee: string) => t("sessions", { n, fee }),
  };
  const head = {
    batch: t("exportHead.batch"),
    child: t("exportHead.child"),
    parent: t("exportHead.parent"),
    phone: t("exportHead.phone"),
    fee: t("exportHead.fee"),
    amount: t("exportHead.amount"),
    status: t("exportHead.status"),
  };
  const rows = d.rows.map((r) => ({
    batch: r.batch,
    child: r.child ?? "",
    parent: r.parent ?? "",
    phone: r.phone ? `+91 ${r.phone.slice(0, 5)} ${r.phone.slice(5)}` : "",
    fee: dueLine(r, locale, words),
    amount: r.amount,
    status: r.status === "paid" && r.method ? t(`paidBy.${r.method}`) : t(`chip.${r.status === "due" && r.parent_said_at ? "said" : r.status}`),
  }));
  const file = await feesXlsx(`${monthName(month, locale)} · ${tr("exportWarning")}  ·  ${tr("exportWarningHi")}`, head, rows, ["phone"]);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-fees-${month.slice(0, 7)}.xlsx"`,
    },
  });
}
