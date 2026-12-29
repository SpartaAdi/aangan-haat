import { BODY, BRAND, DISPLAY, drawToran, INK, INK2, LINE, loadFonts, roundRect, textBlock, type Block } from "@/lib/host/poster-draw";

/**
 * S13d2 · the certificate as a picture, drawn on the parent's phone with the poster's own text code (Hindi needs it).
 * R4b: Aangan's look since the redesign, as on the poster: the page's cream, the bunting, one white card. Same words.
 */
export type CertificateSpec = { lang: "en" | "hi"; title: string; child: string; result: string; event: string; date: string; recorded: string; society: string };

/** 4:3, big enough to print on A5. */
export const CERTIFICATE_PX = { w: 1600, h: 1200 } as const;

export const loadCertificateFonts = (s: CertificateSpec) => loadFonts(Object.values(s).join(" "));

/** Hindi puts the event before what the child did ("… में हिस्सा लिया"), English after it ("Took part in …"). */
export const certificateLines = (s: Pick<CertificateSpec, "lang" | "result" | "event">) => (s.lang === "hi" ? (["event", "result"] as const) : (["result", "event"] as const));

/** Only the lines given: never a surname, age, tower, flat, photo, seal or signature. False if it doesn't fit. */
export function drawCertificate(canvas: HTMLCanvasElement, s: CertificateSpec): boolean {
  const { w: W, h: H } = CERTIFICATE_PX;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff9f1";
  ctx.fillRect(0, 0, W, H);
  const card = { x: 56, y: drawToran(ctx, W) + 8, w: W - 112, h: 0 };
  card.h = H - card.y - 56;
  ctx.fillStyle = LINE;
  roundRect(ctx, card.x - 4, card.y - 4, card.w + 8, card.h + 8, 48);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, card.x, card.y, card.w, card.h, 44);
  ctx.fill();

  const lh = s.lang === "hi" ? 1.35 : 1.2;
  const line = (text: string, size: number, color: string, display = false): Block =>
    textBlock(ctx, { text, font: `${display ? 700 : 400} ${size}px ${display ? DISPLAY : BODY}`, size, lh, color, width: W - 240, balance: true, sheetW: W });
  const middle = { event: line(s.event, 64, INK, true), result: line(s.result, 48, INK2) };
  const blocks = [line(s.title, 60, BRAND, true), line(s.child, 118, INK, true), ...certificateLines(s).map((k) => middle[k]), line(s.date, 44, INK2), line(s.recorded, 40, INK2), line(s.society, 40, INK2)];
  const room = card.h - 80;
  const tall = blocks.reduce((n, b) => n + b.h, 0);
  const gap = Math.min(34, (room - tall) / (blocks.length - 1));
  let y = card.y + (card.h - tall - gap * (blocks.length - 1)) / 2;
  for (const b of blocks) {
    b.draw(y);
    y += b.h + gap;
  }
  return gap >= 0;
}
