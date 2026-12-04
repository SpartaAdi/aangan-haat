import { NextResponse, type NextRequest } from "next/server";
import { INTENT_COOKIE, MOBILE_SKIP_COOKIE } from "@/lib/auth/flow";
import { isInviteToken } from "@/lib/roster/invite";

export const dynamic = "force-dynamic";

/** Invite → "Add mobile number": the existing add-mobile screen, then back to the invite to confirm. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = req.nextUrl.clone();
  url.pathname = "/signin/mobile";
  url.search = "";
  const res = NextResponse.redirect(url);
  res.headers.set("referrer-policy", "no-referrer");
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  const next = isInviteToken(token) ? `/join/${token}` : "/activities";
  res.cookies.set(INTENT_COOKIE, JSON.stringify({ as: "resident", next }), { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 });
  res.cookies.delete(MOBILE_SKIP_COOKIE);
  return res;
}
