import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { feesXlsx } from "@/lib/fees/export";
import { loadMyPageOf } from "@/lib/host/load";
import { indiaToday } from "@/lib/attendance/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, private", "referrer-policy": "no-referrer" };

type Row = {
  pickup_on: string;
  customer: string;
  tower: string;
  flat: string | null;
  item: string;
  qty: number;
  price_paise: number;
  status: "open" | "ready" | "collected";
  paid_method: "upi" | "cash" | "other" | null;
};

/** S11a · Excel of her food orders (every order still kept, 180 days). POST from this site only, like the fees export. */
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
  const page = await loadMyPageOf(supabase, ["food"], true);
  if (!page || page.type !== "food") return new NextResponse(null, { status: 404, headers: NO_STORE });
  // food_export checks ownership and writes audit_log (count only, like fees).
  const { data, error } = await supabase.rpc("food_export", { p_business: page.id });
  if (error) return new NextResponse(null, { status: error.code === "54000" ? 429 : 500, headers: NO_STORE });
  const t = await getTranslations("food");
  const head = {
    pickup: t("exportHead.pickup"),
    customer: t("exportHead.customer"),
    tower: t("exportHead.tower"),
    flat: t("exportHead.flat"),
    item: t("exportHead.item"),
    qty: t("exportHead.qty"),
    price: t("exportHead.price"),
    status: t("exportHead.status"),
    paid: t("exportHead.paid"),
  };
  const rows = ((data ?? []) as Row[]).map((r) => ({
    pickup: r.pickup_on,
    customer: r.customer,
    tower: r.tower,
    flat: r.flat ?? "",
    item: r.item,
    qty: r.qty,
    price: r.price_paise / 100,
    status: r.status === "open" ? t("statusOpen") : t(r.status),
    paid: r.paid_method ? t(`method.${r.paid_method}`) : "",
  }));
  const file = await feesXlsx(`${page.name} · ${t("exportWarning")}  ·  ${t("exportWarningHi")}`, head, rows, ["flat"]);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-food-orders-${indiaToday()}.xlsx"`,
    },
  });
}
