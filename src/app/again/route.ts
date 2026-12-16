import { NextResponse, type NextRequest } from "next/server";

/**
 * S10e Part C1 · "Try again" on a screen that took longer than 8 s to load. Sends the phone back to the page it was
 * opening (the Referer header, same site only) as a fresh, full load. Anything else → Home. Never sends anything.
 */
export function GET(req: NextRequest) {
  let to = "/";
  const ref = req.headers.get("referer");
  if (ref) {
    try {
      const u = new URL(ref);
      if (u.origin === req.nextUrl.origin && u.pathname !== "/again") to = `${u.pathname}${u.search}`;
    } catch {
      // A broken header: Home.
    }
  }
  return NextResponse.redirect(new URL(to, req.nextUrl.origin), 303);
}
