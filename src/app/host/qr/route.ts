import { NextResponse, type NextRequest } from "next/server";
import { loadMyPage } from "@/lib/host/load";
import { qrPng, qrSvg } from "@/lib/host/qr";
import { qrTarget } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Your page → Poster → "Download QR code" (PNG or SVG). The host's own live page only (RLS: owner).
 * The QR holds /p/<code>?s=qr — never the name part, so a renamed page never breaks a printed code.
 * Previews encode the preview address (same database); Production the canonical one.
 */
export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") === "svg" ? "svg" : "png";
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase).catch(() => null);
  if (!page || page.status !== "live") return new NextResponse(null, { status: 404 });
  const target = qrTarget(await appOrigin(), page.page_code);
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="aangan-${page.page_code}-qr.${format}"`,
    "X-Content-Type-Options": "nosniff",
  };
  if (format === "svg") return new NextResponse(await qrSvg(target), { headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" } });
  return new NextResponse(new Uint8Array(await qrPng(target)), { headers: { ...headers, "Content-Type": "image/png" } });
}
