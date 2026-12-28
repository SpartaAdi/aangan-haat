import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { PAGE_COOKIE, loadMyPages } from "@/lib/host/load";
import { doorPath, feesDoor, type PageDoor } from "@/lib/host/work";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * R2a · a door to one page's screen when she has several pages of the same kind (and the chips on My page): makes it the
 * page in use (the same cookie as Your pages › choose), then opens the screen. Only one of her own pages (RLS); anything
 * else goes to Today.
 */
const DOORS: readonly (PageDoor | "setup")[] = ["work", "add", "pay", "message", "batch", "page", "setup"];
/** R4b · the first step of an extra tool that belongs to one page. */
const TOOLS: Record<string, string> = { poster: "/host/poster", tiffin: "/host/food/tiffin", menu: "/host/food/drop" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const to = (req.nextUrl.searchParams.get("to") ?? "page") as PageDoor | "setup";
  const home = new URL("/host/today", req.url);
  if (!(await accountOrGuest())) return NextResponse.redirect(new URL("/signin?as=host&next=/host/today", req.url));
  const tool = Object.hasOwn(TOOLS, to) ? TOOLS[to] : undefined;
  if (!tool && !DOORS.includes(to)) return NextResponse.redirect(home);
  const page = (await loadMyPages(await createSupabaseServer())).find((p) => p.id === id);
  if (!page) return NextResponse.redirect(home);
  const path = page.closed_at || to === "page" ? "/host" : tool ? tool : to === "setup" ? "/onboarding/setup" : to === "pay" && page.type !== "event" ? feesDoor(page.id) : doorPath(page.type, to);
  (await cookies()).set(PAGE_COOKIE, page.id, { path: "/", sameSite: "lax", secure: req.nextUrl.protocol === "https:", httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  const res = NextResponse.redirect(new URL(path, req.url), 303);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
