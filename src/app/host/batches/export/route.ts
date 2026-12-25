import { NextResponse, type NextRequest } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPageOf, loadMyPages } from "@/lib/host/load";
import { rosterXlsx, type ExportRow } from "@/lib/roster/export";
import { discountText, shortDate } from "@/lib/roster/format";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, private", "referrer-policy": "no-referrer" };

/** Only a form POST from this site (Origin must match). GET → 405, so no prefetch or link preview can fetch it. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}

type Raw = {
  batch_name: string;
  batch_active: boolean;
  parent_name: string | null;
  parent_phone: string;
  child_first_name: string | null;
  age_band: string;
  status: "trial" | "active" | "left";
  joined_on: string;
  left_on: string | null;
  fee: number;
  discount_pct: number | null;
  discount_off: number | null;
  discount_reason: string | null;
  final_fee: number;
};

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new NextResponse(null, { status: 403, headers: NO_STORE });
  const account = await accountOrGuest().catch(() => null);
  if (!account) return new NextResponse(null, { status: 401, headers: NO_STORE });
  const supabase = await createSupabaseServer();
  // R2a: the Students tab lists every open class page, so the file does too. A closed page she has chosen comes along:
  // its students stay hers to download until the page is deleted.
  const [mine, chosen] = await Promise.all([loadMyPages(supabase), loadMyPageOf(supabase, ["class"], true)]);
  const pages = mine.filter((p) => p.type === "class" && (!p.closed_at || p.id === chosen?.id));
  if (!pages.length) return new NextResponse(null, { status: 404, headers: NO_STORE });

  // roster_export checks ownership and writes audit_log (actor, business, row count) before returning rows.
  const data: Raw[] = [];
  for (const p of pages) {
    const r = await supabase.rpc("roster_export", { p_business: p.id });
    if (r.error) return new NextResponse(null, { status: r.error.code === "54000" ? 429 : 500, headers: NO_STORE });
    data.push(...((r.data ?? []) as Raw[]).map((x) => (pages.length > 1 ? { ...x, batch_name: `${x.batch_name} (${p.name})` } : x)));
  }

  const [t, locale] = await Promise.all([getTranslations("roster"), getLocale() as Promise<Locale>]);
  const reasonText = (r: string) => (r === "sibling" || r === "early_joiner" ? t(`reasons.${r}`) : r);
  const head: ExportRow = {
    batch: t("exportHead.batch"),
    parent: t("exportHead.parent"),
    phone: t("exportHead.phone"),
    child: t("exportHead.child"),
    age: t("exportHead.age"),
    status: t("exportHead.status"),
    joined: t("exportHead.joined"),
    discount: t("exportHead.discount"),
  };
  const rows: ExportRow[] = data.map((r) => {
    const d = discountText(r, locale, t("offWord"), reasonText);
    return {
      batch: r.batch_name,
      parent: r.parent_name ?? "",
      phone: `+91 ${r.parent_phone.slice(0, 5)} ${r.parent_phone.slice(5)}`,
      child: r.child_first_name ?? "",
      age: r.age_band === "adults" ? t("adults") : r.age_band.replace("-", "–"),
      status: r.status === "left" && r.left_on ? t("leftOn", { date: shortDate(r.left_on, locale) }) : t(`status.${r.status}`),
      joined: shortDate(r.joined_on, locale),
      discount: d ? `${d} → ${formatINR(r.final_fee, locale)}` : "",
    };
  });
  const file = await rosterXlsx(`${t("exportWarning")}  ·  ${t("exportWarningHi")}`, head, rows);
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-students-${day}.xlsx"`,
    },
  });
}
