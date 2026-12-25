import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { colors } from "@/design/tokens";
import { loadPublicPage } from "@/lib/host/public";
import { photoUrl } from "@/lib/host/rules";
import { shareFacts } from "@/lib/host/share-facts";
import { supabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

const fonts = Promise.all([
  readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-latin-800-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-latin-ext-800-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/fonts/mukta-latin-600-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/mark.svg")),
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

/** Big letters, however long the name is: up to three lines. */
const nameSize = (n: string) => (n.length <= 16 ? 84 : n.length <= 30 ? 70 : 58);

/**
 * WhatsApp / social preview picture, 1200 × 630, read as small as a chat bubble: the page's name, ages, days and price
 * in big letters, with the space's own photo beside them (never under them). No photo → the words take the room. The
 * page name also comes from og:title, which WhatsApp draws in any script. Never the flat.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const page = await loadPublicPage(code);
  const [baloo, rupee, mukta, mark] = await fonts;
  const live = page.state === "live" ? page : null;
  const base = supabaseConfig()?.url ?? "";
  const cover = live && live.photos[0] ? await asDataUrl(photoUrl(base, live.id, live.photos[0].id, "large")) : null;
  const place = live ? (live.location_kind === "clubhouse" ? "Clubhouse" : `Tower ${live.tower ?? ""}`) : "";
  const name = live && LATIN.test(live.name) ? live.name : null;
  const facts = live && req.nextUrl.searchParams.get("for") !== "event" ? shareFacts(live) : null;
  const lines = [facts?.kind, facts?.who, facts?.days].filter((l): l is string => !!l && LATIN.test(l));

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: colors.bg, color: colors.ink, fontFamily: "Mukta" }}>
        <div style={{ width: cover ? 720 : 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 56px 48px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 34, color: colors["ink-2"] }}>{live ? `${place} · ${SOCIETY}` : SOCIETY}</div>
            {name && <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: nameSize(name), lineHeight: 1.05, marginTop: 14 }}>{name.length > 54 ? `${name.slice(0, 52).trim()}…` : name}</div>}
            {lines.map((l) => (
              <div key={l} style={{ display: "flex", fontSize: 44, lineHeight: 1.25, marginTop: 12 }}>{l}</div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: 58, lineHeight: 1, color: colors.brand, whiteSpace: "pre" }}>
              {/* The sign stands alone, in the one font file that has it: the renderer doesn't look for a letter in a second file. */}
              {(facts?.price ?? "").split(/(₹)/).filter(Boolean).map((part, i) => (
                <span key={i} style={{ fontFamily: part === "₹" ? "Rupee" : "Baloo 2" }}>{part}</span>
              ))}
            </div>
            {/* The sign and the name; with a price beside a photo there is room for the sign only. */}
            <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: "Baloo 2", fontSize: 40, lineHeight: 1 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
              <img src={`data:image/svg+xml;base64,${mark.toString("base64")}`} alt="" width={64} height={64} />
              {!(cover && facts?.price) && <div style={{ display: "flex" }}>{BRAND}</div>}
            </div>
          </div>
        </div>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page
          <img src={cover} alt="" width={480} height={630} style={{ width: 480, height: 630, objectFit: "cover" }} />
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Baloo 2", data: baloo, weight: 800, style: "normal" },
        // Only for "₹", which the first file doesn't have.
        { name: "Rupee", data: rupee, weight: 800, style: "normal" },
        { name: "Mukta", data: mukta, weight: 600, style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
