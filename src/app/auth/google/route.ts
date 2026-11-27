import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/account";
import { INTENT_COOKIE, safeNext } from "@/lib/auth/flow";
import { supabaseConfig } from "@/lib/supabase/config";

/**
 * "Continue with Google" is a plain link to here (not a server action), so it works before the page's
 * JavaScript has loaded and keeps working on a page opened before a new release.
 * Remembers where to go after sign-in, then sends the person to Google (PKCE verifier in a server cookie).
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const as = req.nextUrl.searchParams.get("as") === "host" ? "host" : "resident";
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const back = req.nextUrl.clone();
  back.pathname = "/signin";
  back.search = new URLSearchParams({ as, next }).toString();

  if (!supabaseConfig()) {
    back.searchParams.set("error", "google-off");
    return NextResponse.redirect(back);
  }

  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  const origin = `${req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "")}://${req.headers.get("x-forwarded-host") ?? req.headers.get("host")}`;
  const res = await auth().googleUrl(`${origin}/auth/callback`);
  if (!res.ok) {
    back.searchParams.set("error", res.reason === "not_configured" ? "google-off" : "google");
    return NextResponse.redirect(back);
  }
  const out = NextResponse.redirect(res.url);
  out.cookies.set(INTENT_COOKIE, JSON.stringify({ as, next }), { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 });
  return out;
}
