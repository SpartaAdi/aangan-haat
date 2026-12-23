/**
 * Draws the A5 poster on a canvas in the phone (S4b, round 2). The browser shapes Hindi correctly on a
 * canvas with the app's own fonts (server-side renderers can't), and the result becomes a real A5 PDF
 * (lib/host/pdf.ts) — no print screen, no "blocked from automatically printing", no wasted paper.
 * Same layout as poster.css: every size is a share of the sheet width ("c" = 1 % of the width).
 */
export type PosterSpec = {
  lang: "en" | "hi";
  brand: string;
  society: string;
  category: string;
  name: string;
  /** Name size in % of the width (posterNameSize). */
  nameSize: number;
  place: string;
  scan: string;
  contact: string;
  url: string;
  /** "Preview — don't print", or null on Production. */
  preview: string | null;
  /** QR modules, row by row, "1" = dark (no quiet zone; 4 modules are added here). */
  qrBits: string;
  qrSize: number;
};

/** A5 at 300 dpi. */
export const POSTER_PX = { w: 1748, h: 2480 } as const;

export const INK = "#1e1a2b";
export const INK2 = "#55506a";
const INK3 = "#6e6985";
export const BRAND = "#5b2ee0";
export const DISPLAY = '"Baloo 2", "Mukta", system-ui, sans-serif';
export const BODY = '"Mukta", "Noto Sans Devanagari", system-ui, sans-serif';

type Ctx = CanvasRenderingContext2D;

function graphemes(s: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment) : Array.from(s);
}

/** Greedy wrap of tokens joined by `joiner`; a token wider than the line is broken by graphemes. */
function greedy(ctx: Ctx, tokens: string[], joiner: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  const fits = (t: string) => ctx.measureText(t).width <= width;
  for (const raw of tokens) {
    const pieces: string[] = [];
    if (fits(raw)) pieces.push(raw);
    else {
      let cur = "";
      for (const g of graphemes(raw)) {
        if (cur && !fits(cur + g)) {
          pieces.push(cur);
          cur = g;
        } else cur += g;
      }
      if (cur) pieces.push(cur);
    }
    for (const p of pieces) {
      const next = line ? line + joiner + p : p;
      if (line && !fits(next)) {
        lines.push(line);
        line = p;
      } else line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Same line count as greedy, but as even as possible (CSS text-wrap: balance). */
function balanced(ctx: Ctx, tokens: string[], joiner: string, width: number): string[] {
  const base = greedy(ctx, tokens, joiner, width);
  if (base.length < 2) return base;
  let lo = width * 0.4;
  let hi = width;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (greedy(ctx, tokens, joiner, mid).length <= base.length) hi = mid;
    else lo = mid;
  }
  return greedy(ctx, tokens, joiner, hi);
}

export type Block = { h: number; draw: (top: number) => void };

/** Centred on the sheet: `sheetW` is its width in pixels (the poster's unless given). */
export function textBlock(ctx: Ctx, opts: { text: string; font: string; size: number; lh: number; color: string; width: number; balance?: boolean; url?: boolean; sheetW?: number }): Block {
  ctx.font = opts.font;
  const tokens = opts.url ? (opts.text.match(/[^/\-.]*[/\-.]?/g) ?? []).filter(Boolean) : opts.text.split(/\s+/).filter(Boolean);
  const joiner = opts.url ? "" : " ";
  const lines = opts.balance ? balanced(ctx, tokens, joiner, opts.width) : greedy(ctx, tokens, joiner, opts.width);
  const step = opts.size * opts.lh;
  return {
    h: lines.length * step,
    draw: (top) => {
      ctx.font = opts.font;
      ctx.fillStyle = opts.color;
      lines.forEach((l, i) => ctx.fillText(l, (opts.sheetW ?? POSTER_PX.w) / 2, top + (i + 0.5) * step));
    },
  };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Every font face the poster needs, including the Devanagari half, before drawing. */
export const loadPosterFonts = (spec: PosterSpec) => loadFonts([spec.brand, spec.society, spec.category, spec.name, spec.place, spec.scan, spec.contact, spec.preview ?? ""].join(" "));

/** The app's own fonts for exactly these letters. */
export async function loadFonts(sample: string): Promise<void> {
  await Promise.all([
    document.fonts.load(`700 40px "Baloo 2"`, sample),
    document.fonts.load(`400 40px "Mukta"`, sample),
    document.fonts.load(`600 40px "Mukta"`, sample),
  ]).catch(() => undefined);
  await document.fonts.ready;
}

/** Draws the poster; returns false if it would not fit on the sheet (never expected: posterNameSize). */
export function drawPoster(canvas: HTMLCanvasElement, spec: PosterSpec): boolean {
  const { w: W, h: H } = POSTER_PX;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const c = W / 100;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  const band = 2.2 * c;
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 0, W * 0.7, band);
  ctx.fillStyle = "#ffb020";
  ctx.fillRect(W * 0.7, 0, W * 0.3, band);

  const maxW = 86 * c;
  const gap = 2 * c;
  const nameLh = spec.lang === "hi" ? 1.3 : 1.18;

  const brand = textBlock(ctx, { text: spec.brand, font: `700 ${5.4 * c}px ${DISPLAY}`, size: 5.4 * c, lh: 1.1, color: BRAND, width: maxW });
  const society = textBlock(ctx, { text: spec.society, font: `400 ${3.3 * c}px ${BODY}`, size: 3.3 * c, lh: 1.3, color: INK2, width: maxW });
  const chipText = textBlock(ctx, { text: spec.category, font: `600 ${4 * c}px ${BODY}`, size: 4 * c, lh: 1.3, color: "#4a22c4", width: maxW - 5.2 * c });
  ctx.font = `600 ${4 * c}px ${BODY}`;
  const chipW = Math.min(maxW, ctx.measureText(spec.category).width + 5.2 * c);
  const chip: Block = {
    h: 2 * c + chipText.h + 1.6 * c,
    draw: (top) => {
      ctx.fillStyle = "#efe9ff";
      roundRect(ctx, (W - chipW) / 2, top + 2 * c, chipW, chipText.h + 1.6 * c, 1.6 * c);
      ctx.fill();
      chipText.draw(top + 2 * c + 0.8 * c);
    },
  };
  const name = textBlock(ctx, { text: spec.name, font: `700 ${spec.nameSize * c}px ${DISPLAY}`, size: spec.nameSize * c, lh: nameLh, color: INK, width: maxW, balance: true });
  const place = textBlock(ctx, { text: spec.place, font: `400 ${4.4 * c}px ${BODY}`, size: 4.4 * c, lh: 1.3, color: INK2, width: maxW });

  const qrBox = 46 * c;
  const qr: Block = {
    h: qrBox,
    draw: (top) => {
      const x = (W - qrBox) / 2;
      ctx.fillStyle = "#e6e1f5";
      roundRect(ctx, x - 0.35 * c, top - 0.35 * c, qrBox + 0.7 * c, qrBox + 0.7 * c, 2.3 * c);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      roundRect(ctx, x, top, qrBox, qrBox, 2 * c);
      ctx.fill();
      // Whole pixels per module, so every module edge is sharp; 4 white modules all round (quiet zone).
      const n = spec.qrSize;
      const m = Math.floor(qrBox / (n + 8));
      const ox = Math.round(x + (qrBox - m * n) / 2);
      const oy = Math.round(top + (qrBox - m * n) / 2);
      ctx.fillStyle = INK;
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (spec.qrBits[r * n + col] === "1") ctx.fillRect(ox + col * m, oy + r * m, m, m);
    },
  };
  const scan = textBlock(ctx, { text: spec.scan, font: `700 ${6 * c}px ${DISPLAY}`, size: 6 * c, lh: 1.2, color: BRAND, width: maxW });
  const contact = textBlock(ctx, { text: spec.contact, font: `400 ${3.5 * c}px ${BODY}`, size: 3.5 * c, lh: 1.35, color: INK2, width: maxW * 0.9 });
  const url = textBlock(ctx, { text: spec.url, font: `400 ${3 * c}px ${BODY}`, size: 3 * c, lh: 1.3, color: INK3, width: maxW, url: true });

  const top = [brand, society, chip, name, place];
  const bottom = [qr, scan, contact, url];
  const stackH = (bs: Block[]) => bs.reduce((s, b) => s + b.h, 0) + gap * (bs.length - 1);
  const innerTop = band + 6 * c;
  const innerBottom = H - 5 * c;
  // The free space sits above the QR (CSS margin-top: auto); it may shrink but never below half a gap.
  const fits = stackH(top) + gap / 4 + stackH(bottom) <= innerBottom - innerTop;

  // The watermark goes under the QR, so a preview poster still scans.
  if (spec.preview) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-30 * Math.PI) / 180);
    ctx.font = `700 ${9 * c}px ${DISPLAY}`;
    const tw = ctx.measureText(spec.preview).width;
    ctx.strokeStyle = "rgba(192, 38, 45, 0.28)";
    ctx.lineWidth = 0.6 * c;
    roundRect(ctx, -tw / 2 - 3 * c, -7.5 * c, tw + 6 * c, 15 * c, 2 * c);
    ctx.stroke();
    ctx.fillStyle = "rgba(192, 38, 45, 0.28)";
    ctx.fillText(spec.preview, 0, 0);
    ctx.restore();
  }

  let y = innerTop;
  for (const b of top) {
    b.draw(y);
    y += b.h + gap;
  }
  y = innerBottom - stackH(bottom);
  for (const b of bottom) {
    b.draw(y);
    y += b.h + gap;
  }
  return fits;
}
