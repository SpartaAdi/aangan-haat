import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * F2 · a name as joined letters, for the share picture. The picture's own renderer can't join Devanagari (a vowel sign
 * lands beside its letter, a half letter stays whole), so until now a Hindi name was left out. Here HarfBuzz, the shaper
 * browsers use, sets the letters and hands back their outlines; the picture shows them as a drawing. The same way for
 * Latin names, so every name wraps by its true width and never breaks inside a word (A5).
 * Server only. If the shaper can't start, or the name has a letter the font doesn't have, the answer is null and the
 * picture falls back to what it did before: a broken letter is worse than none.
 */
type Shaped = { width: number; paths: string };
type Shaper = { upem: number; shape(text: string): Shaped | null };

let shaper: Promise<Shaper | null> | undefined;

async function start(): Promise<Shaper | null> {
  try {
    const [hb, data] = await Promise.all([import("harfbuzzjs"), readFile(join(process.cwd(), "src/app/og/fonts/baloo-2-800-deva.ttf"))]);
    const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer));
    const font = new hb.Font(face);
    const upem = face.upem;
    return {
      upem,
      shape(text) {
        const buffer = new hb.Buffer();
        buffer.addText(text);
        buffer.guessSegmentProperties();
        hb.shape(font, buffer);
        const infos = buffer.getGlyphInfos();
        const positions = buffer.getGlyphPositions();
        let x = 0;
        let paths = "";
        for (let i = 0; i < infos.length; i++) {
          const glyph = infos[i]!.codepoint;
          // Glyph 0 is the font's "no such letter" box.
          if (glyph === 0) return null;
          const p = positions[i]!;
          const d = font.glyphToPath(glyph);
          if (d) paths += `<path transform="translate(${x + p.xOffset} ${-p.yOffset}) scale(1 -1)" d="${d}"/>`;
          x += p.xAdvance;
        }
        return { width: x, paths };
      },
    };
  } catch {
    return null;
  }
}

export type NameLetters = { svg: string; width: number; height: number; lines: number; size: number };

const DEVANAGARI = /[\u0900-\u097f]/;

/**
 * The name set in Baloo 2 at weight 800, white, in the largest of `sizes` at which every word fits `width` and the lines
 * fit `height`. Longer than that at the smallest size: it ends with "…" on the last line that fits.
 */
/** Emoji, and the invisible marks that join or style them. */
const PICTURES = /[\p{Extended_Pictographic}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}\u{1f1e6}-\u{1f1ff}]+/gu;

export async function nameLetters(name: string, o: { width: number; height: number; sizes: number[]; color?: string }): Promise<NameLetters | null> {
  const hb = await (shaper ??= start());
  // A little picture in a name ("Ritu's Cakes 🎂") isn't a letter: it is left out and the words are still drawn.
  const words = name.replace(PICTURES, " ").trim().split(/\s+/).filter(Boolean);
  if (!hb || !words.length) return null;
  const shaped: Shaped[] = [];
  for (const w of words) {
    const s = hb.shape(w);
    if (!s) return null;
    shaped.push(s);
  }
  const space = hb.shape("a a")!.width - 2 * hb.shape("a")!.width;
  const dots = hb.shape("…");
  // Vowel signs and the reph stand above the headline, and some below the letter: Hindi lines need more air.
  const tall = DEVANAGARI.test(name);
  const lead = tall ? 1.3 : 1.1;

  const wrap = (size: number) => {
    const k = size / hb.upem;
    const lines: { words: Shaped[]; width: number }[] = [];
    for (const w of shaped) {
      const last = lines[lines.length - 1];
      if (last && (last.width + space + w.width) * k <= o.width) {
        last.words.push(w);
        last.width += space + w.width;
      } else lines.push({ words: [w], width: w.width });
    }
    return { k, lines, fits: lines.every((l) => l.width * k <= o.width) && lines.length * size * lead <= o.height };
  };

  const sizes = [...o.sizes].sort((a, b) => b - a);
  let size = sizes[sizes.length - 1]!;
  let set = wrap(size);
  for (const s of sizes) {
    const tryIt = wrap(s);
    if (tryIt.fits) {
      size = s;
      set = tryIt;
      break;
    }
  }
  let { lines } = set;
  const { k } = set;
  const room = Math.max(1, Math.floor(o.height / (size * lead)));
  if (lines.length > room) {
    lines = lines.slice(0, room);
    const last = lines[room - 1]!;
    if (dots) {
      while (last.words.length > 1 && (last.width + dots.width) * k > o.width) last.width -= space + last.words.pop()!.width;
      last.words.push(dots);
      last.width += dots.width;
    }
  }
  // A single word wider than the board at the smallest size: shrink the drawing, never cut a letter.
  const widest = Math.max(...lines.map((l) => l.width)) * k;
  const fit = widest > o.width ? o.width / widest : 1;

  const top = (tall ? 0.98 : 0.82) * size;
  let body = "";
  lines.forEach((l, i) => {
    let x = 0;
    for (const w of l.words) {
      body += `<g transform="translate(${Math.round(x * k * 100) / 100} ${Math.round((top + i * size * lead) * 100) / 100}) scale(${k})">${w.paths}</g>`;
      x += w.width + (w === dots ? 0 : space);
    }
  });
  const width = Math.ceil(widest * fit);
  const height = Math.ceil(lines.length * size * lead * fit);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${Math.ceil(widest)} ${Math.ceil(lines.length * size * lead)}" fill="${o.color ?? "#FFFFFF"}">${body}</svg>`;
  return { svg, width, height, lines: lines.length, size };
}
