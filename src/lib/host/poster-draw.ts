import { TORAN, toranFlag } from "@/components/aangan/Toran";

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
  /** QR size in % of the width (posterQrSize). */
  qrBox: number;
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

/** A5 at 300 dpi. Aangan's look since the redesign (R4b): bunting, the violet card of the app's screens, QR black on white. */
export const POSTER_PX = { w: 1748, h: 2480 } as const;

export const INK = "#1e1a2b";
export const INK2 = "#55506a";
/** The app's lead card and the quiet words on it (globals.css: --color-lead, --color-lead-sub). */
const LEAD = "#43209f";
const LEAD_SUB = "#ddd3ff";
export const LINE = "#eadfd3";
const PREVIEW_INK = "#a81f27";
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

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The bunting of the app's Home, `width` pixels wide from the left edge; returns its height. */
export function drawToran(ctx: Ctx, width: number): number {
  const k = width / TORAN.w;
  ctx.save();
  ctx.scale(k, k);
  ctx.strokeStyle = "rgba(30, 26, 43, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.quadraticCurveTo(TORAN.w / 2, 22, TORAN.w, 6);
  ctx.stroke();
  TORAN.flags.forEach((fill, i) => {
    const { x, y } = toranFlag(i);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x + 11, y);
    ctx.lineTo(x, y + 18);
    ctx.fill();
  });
  ctx.restore();
  return TORAN.h * k;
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
  const toran = drawToran(ctx, W);

  const maxW = 88 * c;
  const gap = 1.6 * c;
  const nameLh = spec.lang === "hi" ? 1.3 : 1.18;

  const brand = textBlock(ctx, { text: spec.brand, font: `700 ${5.4 * c}px ${DISPLAY}`, size: 5.4 * c, lh: 1.1, color: BRAND, width: maxW });
  const society = textBlock(ctx, { text: spec.society, font: `400 ${3.3 * c}px ${BODY}`, size: 3.3 * c, lh: 1.3, color: INK2, width: maxW });
  // The card: what it is, the page's name, the tower.
  const pad = 4.5 * c;
  const inner = maxW - 2 * pad;
  const category = textBlock(ctx, { text: spec.category, font: `600 ${4 * c}px ${BODY}`, size: 4 * c, lh: 1.3, color: LEAD_SUB, width: inner });
  const name = textBlock(ctx, { text: spec.name, font: `700 ${spec.nameSize * c}px ${DISPLAY}`, size: spec.nameSize * c, lh: nameLh, color: "#ffffff", width: inner, balance: true });
  const place = textBlock(ctx, { text: spec.place, font: `400 ${4.4 * c}px ${BODY}`, size: 4.4 * c, lh: 1.3, color: LEAD_SUB, width: inner });
  const onCard = [category, name, place];
  const card: Block = {
    h: 2 * pad + onCard.reduce((h, b) => h + b.h, 0) + 2 * c,
    draw: (top) => {
      ctx.fillStyle = LEAD;
      roundRect(ctx, (W - maxW) / 2, top, maxW, card.h, 4.5 * c);
      ctx.fill();
      let y = top + pad;
      for (const b of onCard) {
        b.draw(y);
        y += b.h + c;
      }
    },
  };

  const qrBox = spec.qrBox * c;
  const qr: Block = {
    h: qrBox,
    draw: (top) => {
      const x = (W - qrBox) / 2;
      ctx.fillStyle = LINE;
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
  const contact = textBlock(ctx, { text: spec.contact, font: `400 ${3.5 * c}px ${BODY}`, size: 3.5 * c, lh: 1.35, color: INK2, width: maxW * 0.9, balance: true });
  const url = textBlock(ctx, { text: spec.url, font: `400 ${3 * c}px ${BODY}`, size: 3 * c, lh: 1.3, color: INK2, width: maxW, url: true });

  const top = [brand, society, card];
  const bottom = [scan, contact, url];
  const stackH = (bs: Block[], between: number) => bs.reduce((s, b) => s + b.h, 0) + between * (bs.length - 1);
  const topH = stackH(top, gap);
  const bottomH = stackH(bottom, 0.8 * c);
  const innerTop = toran + c;
  const innerBottom = H - 4.5 * c;
  // The QR stands in the middle of the room between the card and the words under it; that room may shrink to one gap.
  const room = innerBottom - innerTop - topH - bottomH - qrBox;
  const fits = room >= 2 * gap;

  let y = innerTop;
  for (const b of top) {
    b.draw(y);
    y += b.h + gap;
  }
  const qrTop = innerBottom - bottomH - room / 2 - qrBox;
  qr.draw(qrTop);
  // A preview says so on both sides of the code, in full: it covers no word and no part of the code.
  if (spec.preview)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(W / 2 + side * (qrBox / 2 + 7.4 * c), qrTop + qrBox / 2);
      ctx.rotate((side * Math.PI) / 2);
      ctx.font = `700 ${3.6 * c}px ${DISPLAY}`;
      const long = ctx.measureText(spec.preview).width + 4 * c;
      ctx.strokeStyle = PREVIEW_INK;
      ctx.fillStyle = PREVIEW_INK;
      ctx.lineWidth = 0.4 * c;
      roundRect(ctx, -long / 2, -3.4 * c, long, 6.8 * c, 1.6 * c);
      ctx.stroke();
      ctx.fillText(spec.preview, 0, 0);
      ctx.restore();
    }
  y = innerBottom - bottomH;
  for (const b of bottom) {
    b.draw(y);
    y += b.h + 0.8 * c;
  }
  return fits;
}
