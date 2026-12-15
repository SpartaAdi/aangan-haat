import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { PAGE_COOKIE, loadMyPages } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S10d Part A · Your classes lists batches from every page. A tap on one works on that batch's page: this makes it
 * the page in use (the same cookie as Your pages › choose) and opens the batch screen. Only a batch on one of my own
 * pages (RLS: the owner reads her batches); anything else goes to Today.
 */
const UUID = /^[0-9a-f-]{36}$/i;
const TARGETS = { students: (b: string) => `/host/batches/${b}`, edit: (b: string) => `/host/batches/${b}/edit`, extra: (b: string) => `/host/today/extra?batch=${b}&more=1` } as const;

export async function GET(req: NextRequest, { params }: { params: Promise<{ batch: string }> }) {
  const { batch } = await params;
  const to = req.nextUrl.searchParams.get("to") ?? "students";
  const home = new URL("/host/today", req.url);
  if (!(await accountOrGuest())) return NextResponse.redirect(new URL("/signin?as=host&next=/host/today", req.url));
  if (!UUID.test(batch) || !(to in TARGETS)) return NextResponse.redirect(home);
  const supabase = await createSupabaseServer();
  const [{ data }, pages] = await Promise.all([supabase.from("batch").select("business_id").eq("id", batch).eq("active", true).maybeSingle(), loadMyPages(supabase)]);
  const page = pages.find((p) => p.id === (data as { business_id?: string } | null)?.business_id);
  if (!page) return NextResponse.redirect(home);
  const secure = req.nextUrl.protocol === "https:";
  (await cookies()).set(PAGE_COOKIE, page.id, { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  const res = NextResponse.redirect(new URL(TARGETS[to as keyof typeof TARGETS](batch), req.url), 303);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
