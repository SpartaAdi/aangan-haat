import { NextResponse, type NextRequest } from "next/server";
import { INTENT_COOKIE, MOBILE_SKIP_COOKIE } from "@/lib/auth/flow";
import { EVENT_PATH } from "@/lib/events/rules";
import { trialRoad } from "@/lib/trials/road";

export const dynamic = "force-dynamic";

/** S10 · trial sheet → "Add mobile number": the existing add-mobile screen, then back to the same page with its trial
 * (?trial=1, or R3a ?trial=send), or to a class's waitlist page (S13c) or an event (S13d1). Only those paths are accepted
 * as the way back. R3a: someone who left sign-up half way lands on the step where they stopped. */
export function GET(req: NextRequest) {
  const want = req.nextUrl.searchParams.get("next") ?? "";
  const next = trialRoad(want) || /^\/waitlist\/[0-9a-f-]{36}$/.test(want) || EVENT_PATH.test(want) ? want : "/";
  const url = req.nextUrl.clone();
  url.pathname = "/signin/mobile";
  url.search = "";
  const res = NextResponse.redirect(url);
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  res.cookies.set(INTENT_COOKIE, JSON.stringify({ as: "resident", next }), { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 });
  res.cookies.delete(MOBILE_SKIP_COOKIE);
  return res;
}
