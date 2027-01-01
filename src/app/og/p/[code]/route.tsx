import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { colors } from "@/design/tokens";
import { loadPublicPage } from "@/lib/host/public";
import { photoUrl } from "@/lib/host/rules";
import { shareFacts, shareKind } from "@/lib/host/share-facts";
import { emblemFor, emblemSvg } from "@/lib/sign/art";
import { nameLetters } from "@/lib/sign/letters";
import { RULES, SIGN_COLORS, SIGN_GOLD, SIGN_INK, signVariant } from "@/lib/sign/look";
import { boardSvg } from "@/lib/sign/paint";
import { supabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

const fonts = Promise.all([
  readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-latin-800-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-latin-ext-800-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/fonts/mukta-latin-600-normal.woff")),
  readFile(join(process.cwd(), "src/app/og/mark.svg")),
]);

/**
 * The image renderer can't shape Devanagari (matras and conjuncts break), so its own text is Latin only. F2: the page's
 * name no longer goes through it: `nameLetters` sets it with a real shaper and hands back a drawing, Hindi included.
 */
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

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** Only when the shaper couldn't start: big letters the old way, for a Latin name. */
const nameSize = (n: string) => (n.length <= 16 ? 84 : n.length <= 30 ? 70 : 58);

// The picture, in its own pixels. The sign's unit is 40 (1rem on the page).
const W = 1200;
const H = 630;
const EDGE = 36;
const PHOTO = 440;
const U = 40;
const PAD = 44;

/**
 * WhatsApp / social preview picture, 1200 × 630, read as small as a chat bubble. F2: the host's painted sign (kind, name,
 * who, tower, her drawing, in her kind's colour and her page's frame), the same board the page opens with. Under it ages,
 * days and price as before; the space's own photo stands beside the sign, never under the words. Never the flat.
 * The page name also comes from og:title, which WhatsApp draws in any script.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const page = await loadPublicPage(code);
  const [baloo, rupee, mukta, mark] = await fonts;
  const live = page.state === "live" ? page : null;
  const markUrl = `data:image/svg+xml;base64,${mark.toString("base64")}`;
  const options = {
    width: W,
    height: H,
    fonts: [
      { name: "Baloo 2", data: baloo, weight: 800 as const, style: "normal" as const },
      // Only for "₹", which the first file doesn't have.
      { name: "Rupee", data: rupee, weight: 800 as const, style: "normal" as const },
      { name: "Mukta", data: mukta, weight: 600 as const, style: "normal" as const },
    ],
  };
  const cache = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

  if (!live) {
    // Paused or not there: no sign, only whose app this is.
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 56px 48px", background: colors.bg, color: colors.ink, fontFamily: "Mukta" }}>
          <div style={{ display: "flex", fontSize: 34, color: colors["ink-2"] }}>{SOCIETY}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 18, fontFamily: "Baloo 2", fontSize: 40, lineHeight: 1 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
            <img src={markUrl} alt="" width={64} height={64} />
            <div style={{ display: "flex" }}>{BRAND}</div>
          </div>
        </div>
      ),
      { ...options, headers: { "cache-control": cache, "x-sign-name": "none" } },
    );
  }

  const base = supabaseConfig()?.url ?? "";
  const cover = live.photos[0] ? await asDataUrl(photoUrl(base, live.id, live.photos[0].id, "large")) : null;
  const place = live.location_kind === "clubhouse" ? "Clubhouse" : `Tower ${live.tower ?? ""}`;
  const facts = req.nextUrl.searchParams.get("for") !== "event" ? shareFacts(live) : null;
  const lines = [facts?.who, facts?.days].filter((l): l is string => !!l && LATIN.test(l));
  const price = facts?.price ?? "";
  const kindText = shareKind(live);
  const kind = kindText && LATIN.test(kindText) ? kindText : null;
  const host = live.host_first_name && LATIN.test(live.host_first_name) ? live.host_first_name : null;
  const by = host ? `by ${host} · ${place}` : place;

  // The board: as wide as the room beside the photo, and taller when nothing stands under it.
  const bw = cover ? W - PHOTO - EDGE - 28 : W - 2 * EDGE;
  const bh = lines.length || price ? 404 : 476;
  const v = signVariant(live.code);
  const color = SIGN_COLORS[live.type];
  const inner = bw - 2 * PAD;
  const foot = 96;
  const nameRoom = bh - 0.7 * U - 30 - 46 - 16 - foot - 6;
  const letters = await nameLetters(live.name, { width: inner, height: nameRoom, sizes: [96, 88, 80, 72, 66, 60, 54, 48, 44, 40], color: SIGN_INK });
  const plain = !letters && LATIN.test(live.name) ? live.name : null;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: colors.bg, color: colors.ink, fontFamily: "Mukta" }}>
        <div style={{ width: cover ? W - PHOTO : W, height: H, display: "flex", flexDirection: "column", padding: `30px ${cover ? 28 : EDGE}px 30px ${EDGE}px` }}>
          <div style={{ width: bw, height: bh, display: "flex", flexDirection: "column", position: "relative", padding: `30px ${PAD}px ${0.7 * U + 16}px`, color: SIGN_INK }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
            <img src={svgUrl(boardSvg(bw, bh, U, v.frame, color, SIGN_GOLD))} alt="" width={bw} height={bh} style={{ position: "absolute", left: 0, top: 0 }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 46, fontSize: 34, lineHeight: 1 }}>
              <div style={{ display: "flex" }}>{letters || plain ? (kind ?? "") : ""}</div>
              <div style={{ display: "flex", fontSize: 30 }}>{SOCIETY}</div>
            </div>
            <div style={{ display: "flex", flexGrow: 1, alignItems: "center", marginTop: 6 }}>
              {letters ? (
                // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page
                <img src={svgUrl(letters.svg)} alt="" width={letters.width} height={letters.height} />
              ) : plain ? (
                <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: Math.min(nameSize(plain), 70), lineHeight: 1.05 }}>{plain.length > 54 ? `${plain.slice(0, 52).trim()}…` : plain}</div>
              ) : (
                // A name in a script the font can't set: the kind of work stands in its place. A broken letter is worse than none.
                <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: 84, lineHeight: 1.05 }}>{kind ?? ""}</div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: foot }}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
                <img src={svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 8" fill="${SIGN_GOLD}"><path d="${RULES[v.rule]}"/></svg>`)} alt="" width={128} height={16} />
                <div style={{ display: "flex", fontSize: 36, lineHeight: 1.2, marginTop: 12 }}>{by}</div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
              <img src={svgUrl(emblemSvg(emblemFor(live.type, live.category), SIGN_GOLD))} alt="" width={foot} height={foot} />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "space-between", padding: "8px 8px 0" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {lines.map((l) => (
                <div key={l} style={{ display: "flex", fontSize: 40, lineHeight: 1.2 }}>{l}</div>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", fontFamily: "Baloo 2", fontSize: 56, lineHeight: 1, color: colors.brand, whiteSpace: "pre" }}>
                {/* The sign stands alone, in the one font file that has it: the renderer doesn't look for a letter in a second file. */}
                {price.split(/(₹)/).filter(Boolean).map((part, i) => (
                  <span key={i} style={{ fontFamily: part === "₹" ? "Rupee" : "Baloo 2" }}>{part}</span>
                ))}
              </div>
              {/* The app's mark and name; with a price beside a photo there is room for the mark only. */}
              <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: "Baloo 2", fontSize: 38, lineHeight: 1 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page */}
                <img src={markUrl} alt="" width={60} height={60} />
                {!(cover && price) && <div style={{ display: "flex" }}>{BRAND}</div>}
              </div>
            </div>
          </div>
        </div>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG by next/og, not a page
          <img src={cover} alt="" width={PHOTO} height={H} style={{ width: PHOTO, height: H, objectFit: "cover" }} />
        )}
      </div>
    ),
    { ...options, headers: { "cache-control": cache, "x-sign-name": letters ? "letters" : plain ? "plain" : "none" } },
  );
}
