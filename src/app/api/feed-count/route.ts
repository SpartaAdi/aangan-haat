import { NextResponse, type NextRequest } from "next/server";
import { applyView, parseView } from "@/lib/discovery/feed";
import { loadFeed } from "@/lib/discovery/load";

/**
 * S9 · the filter sheet's live count ("Show 3 classes"). A number only: live pages in the view, the same facts any
 * guest can see on Home. No per-person data, nothing cached between people.
 */
export async function GET(req: NextRequest) {
  const view = parseView(req.nextUrl.searchParams);
  const n = applyView(await loadFeed(), view).length;
  return NextResponse.json({ n }, { headers: { "cache-control": "no-store" } });
}
