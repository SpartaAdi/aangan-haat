import { NextResponse, type NextRequest } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { indiaToday } from "@/lib/attendance/rules";
import { dataXlsx, type DataExport, type SheetKey } from "@/lib/privacy/export";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, private", "referrer-policy": "no-referrer" };

/** Only a form POST from this site (Origin must match). GET → 405, so no prefetch or link preview can fetch it. */
export function GET() {
  return new NextResponse(null, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}

/**
 * S12a · Download my data. The database function reads only the caller's own rows (auth.uid()), counts the download
 * (3 a day) and returns one jsonb; the Excel file is built here, on the server. Errors go back to the screen.
 */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new NextResponse(null, { status: 403, headers: NO_STORE });
  const back = (e: string) => NextResponse.redirect(new URL(`/profile/data?e=${e}`, origin), { status: 303, headers: NO_STORE });
  const account = await accountOrGuest().catch(() => null);
  if (!account) return NextResponse.redirect(new URL("/signin?next=/profile/data", origin), { status: 303, headers: NO_STORE });
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("my_data_export");
  if (error) return back(error.code === "54000" ? "limit" : "failed");
  const [t, locale] = await Promise.all([getTranslations("myData"), getLocale()]);
  const today = indiaToday();
  const tag = locale === "hi" ? "hi-IN" : "en-IN";
  const made = new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${today}T00:00:00Z`));
  const file = await dataXlsx(
    (data ?? {}) as DataExport,
    {
      sheet: (k: SheetKey) => t(`sheet.${k}`),
      col: (k: string) => {
        const key = `col.${k}` as Parameters<typeof t>[0]; // column names come from the database export
        return t.has(key) ? t(key) : k;
      },
      yes: t("yes"),
      no: t("no"),
      aboutTitle: t("fileAboutTitle"),
      aboutLines: [t("fileAboutMade", { date: made }), t("fileAboutLine"), t("fileAboutPhones"), t("fileAboutAsk")],
      warning: `${t("fileWarn")}  ·  ${t("fileWarnHi")}`,
    },
    tag,
  );
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...NO_STORE,
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="aangan-my-data-${today}.xlsx"`,
    },
  });
}
