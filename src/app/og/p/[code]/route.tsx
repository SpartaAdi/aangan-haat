import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { colors } from "@/design/tokens";
import { loadPublicPage } from "@/lib/host/public";
import { photoUrl } from "@/lib/host/rules";
import { supabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

const fonts = Promise.all([
  readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-latin-800-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/fonts/mukta-latin-600-normal.woff")),
]);

/** The image renderer can't shape Devanagari (matras and conjuncts break), so only Latin text goes in the picture. */
const BRAND = "Aangan Haat";
const SOCIETY = "Tulip Violet";
const LATIN = /^[\x20-\x7EÀ-ɏ‘’–—]+$/;

/** The photo as bytes (our own public bucket, ≤ 3 MB, 3 s), so the renderer never fetches anything itself. */
async function asDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok || res.headers.get("content-type") !== "image/jpeg") return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length <= 3 * 1024 * 1024 ? `data:image/jpeg;base64,${buf.toString("base64")}` : null;
  } catch {
    return null;
  }
}

/**
 * WhatsApp / social preview picture, 1200 × 630: the cover photo of the space + "Tower B2 · Tulip
 * Violet". The page name itself comes from og:title, which WhatsApp draws in any script. Never the flat.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const page = await loadPublicPage(code);
  const [baloo, mukta] = await fonts;
  const live = page.state === "live" ? page : null;
  const base = supabaseConfig()?.url ?? "";
  const cover = live && live.photos[0] ? await asDataUrl(photoUrl(base, live.id, live.photos[0].id, "large")) : null;
  const place = live ? (live.location_kind === "clubhouse" ? "Clubhouse" : `Tower ${live.tower ?? ""}`) : "";
  const name = live && LATIN.test(live.name) ? live.name : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: colors.bg, fontFamily: "Mukta" }}>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page
          <img src={cover} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, width: 1200, height: 630, objectFit: "cover" }} />
        )}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            padding: "28px 48px 36px",
            background: cover ? "linear-gradient(to top, rgba(30,26,43,0.88), rgba(30,26,43,0))" : "transparent",
            color: cover ? "#ffffff" : colors.ink,
          }}
        >
          {name && <div style={{ fontFamily: "Baloo 2", fontSize: 64, lineHeight: 1.1 }}>{name.length > 48 ? `${name.slice(0, 46)}…` : name}</div>}
          <div style={{ display: "flex", fontSize: 34, marginTop: 8 }}>{live ? `${place} · ${SOCIETY}` : SOCIETY}</div>
          <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: 30, marginTop: 12, color: cover ? colors.marigold : colors.brand }}>{BRAND}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Baloo 2", data: baloo, weight: 800, style: "normal" },
        { name: "Mukta", data: mukta, weight: 600, style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
