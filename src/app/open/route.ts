import { NextResponse, type NextRequest } from "next/server";
import { accountOrGuest } from "@/lib/auth/guard";
import { ALERT_VIEW, isAlertScreen } from "@/lib/push/open";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * R5b · A tapped phone alert (src/app/sw.ts): turns the view the alert belongs to, then opens its screen. Only the three
 * fixed screens of ALERT_VIEW; anything else opens Home. It changes nothing but the person's own view, the same field as
 * Profile → Switch to … view, and the database refuses the host view without a host page. Signed out: sign in, then here.
 */
export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to");
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, req.url), 303);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!isAlertScreen(to)) return go("/");
  const view = ALERT_VIEW[to];
  const account = await accountOrGuest();
  if (!account) return go(`/signin?${view === "host" ? "as=host&" : ""}next=${encodeURIComponent(`/open?to=${to}`)}`);
  if (account.profile.last_mode !== view) {
    const supabase = await createSupabaseServer();
    await supabase.from("profile").update({ last_mode: view }).eq("id", account.session.userId);
  }
  return go(to);
}
