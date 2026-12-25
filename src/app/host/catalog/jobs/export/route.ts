import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { feesXlsx } from "@/lib/fees/export";
import { exportPage } from "@/lib/host/export-page";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, private", "referrer-policy": "no-referrer" };

type Row = {
  job_on: string;
  customer: string;
  tower: string;
  flat: string | null;
  item: string;
  qty: number;
  price_paise: number;
  status: "open" | "done";
  paid_method: "upi" | "cash" | "other" | null;
  note: string | null;
};

/** S11b · Excel of her service jobs / made-at-home orders (every one still kept, 180 days). POST from this site only, like the fees export. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new NextResponse(null, { status: 403, headers: NO_STORE });
  const account = await accountOrGuest().catch(() => null);
  if (!account) return new NextResponse(null, { status: 401, headers: NO_STORE });
  const supabase = await createSupabaseServer();
  const page = await exportPage(req, supabase, ["service", "made"]);
  if (!page || (page.type !== "service" && page.type !== "made")) return new NextResponse(null, { status: 404, headers: NO_STORE });
  // catalog_export checks ownership and writes audit_log (count only, like fees).
  const { data, error } = await supabase.rpc("catalog_export", { p_business: page.id });
  if (error) return new NextResponse(null, { status: 500, headers: NO_STORE });
  const [t, tc] = await Promise.all([getTranslations("food"), getTranslations("catalog")]);
  const kind = page.type;
  const head = {
    date: tc("date", { kind }),
    customer: t("exportHead.customer"),
    tower: t("exportHead.tower"),
    flat: t("exportHead.flat"),
    item: t("exportHead.item"),
    qty: t("exportHead.qty"),
    price: t("exportHead.price"),
    status: t("exportHead.status"),
    paid: t("exportHead.paid"),
    note: tc("jobNote"),
  };
  const rows = ((data ?? []) as Row[]).map((r) => ({
    date: r.job_on,
    customer: r.customer,
    tower: r.tower,
    flat: r.flat ?? "",
    item: r.item,
    qty: r.qty,
    price: r.price_paise / 100,
    status: r.status === "done" ? tc("done", { kind }) : tc("open"),
    paid: r.paid_method ? t(`method.${r.paid_method}`) : "",
    note: r.note ?? "",
  }));
  const file = await feesXlsx(`${page.name} · ${t("exportWarning")}  ·  ${t("exportWarningHi")}`, head, rows, ["flat"]);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-${kind === "service" ? "jobs" : "orders"}-${indiaToday()}.xlsx"`,
    },
  });
}
