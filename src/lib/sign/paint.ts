import { FRAMES, type SignFrame } from "./look";

/**
 * F2 · the board as plain outlines, for the two places that can't use the style sheet: the share picture (an SVG inside
 * the picture) and the poster's PDF (canvas, which takes the same path words). The page itself paints it with CSS.
 */
export type Board = {
  /** The board with rounded upper corners and the cut lower edge. */
  board: string;
  /** The painted line inside the edge: one or two strokes, open at the bottom. */
  frame: { d: string; width: number; dash: number[]; round: boolean }[];
};

const n2 = (n: number) => Math.round(n * 100) / 100;

/**
 * @param w board width, @param h whole height including the cut edge, @param u the sign's unit (1rem on a page).
 * All in the caller's pixels.
 */
export function boardPaths(w: number, h: number, u: number, frame: SignFrame | number): Board {
  const kind: SignFrame = typeof frame === "number" ? (FRAMES[frame] ?? "solid") : frame;
  const cut = 0.7 * u;
  const r = 0.6 * u;
  const foot = h - cut;
  // A whole number of scallops, as the style sheet's `round` does.
  const count = Math.max(1, Math.round(w / (2 * cut)));
  const rx = w / (2 * count);
  let board = `M0 ${n2(foot)}V${n2(r)}Q0 0 ${n2(r)} 0H${n2(w - r)}Q${n2(w)} 0 ${n2(w)} ${n2(r)}V${n2(foot)}`;
  for (let i = 0; i < count; i++) board += `a${n2(rx)} ${n2(cut)} 0 0 1 ${n2(-2 * rx)} 0`;
  board += "Z";

  const line = (inset: number, rad: number) => `M${n2(inset)} ${n2(foot)}V${n2(inset + rad)}Q${n2(inset)} ${n2(inset)} ${n2(inset + rad)} ${n2(inset)}H${n2(w - inset - rad)}Q${n2(w - inset)} ${n2(inset)} ${n2(w - inset)} ${n2(inset + rad)}V${n2(foot)}`;
  const thin = 0.09 * u;
  const at = 0.32 * u + thin / 2;
  const frames: Board["frame"] =
    kind === "double"
      ? [
          { d: line(0.26 * u + thin / 2, 0.36 * u), width: thin, dash: [], round: false },
          { d: line(0.26 * u + 0.26 * u - thin / 2, 0.2 * u), width: thin, dash: [], round: false },
        ]
      : kind === "dashed"
        ? [{ d: line(at, 0.36 * u), width: thin, dash: [0.3 * u, 0.22 * u], round: false }]
        : kind === "dotted"
          ? [{ d: line(0.32 * u + 0.08 * u, 0.36 * u), width: 0.16 * u, dash: [0.001, 0.34 * u], round: true }]
          : [{ d: line(at, 0.36 * u), width: thin, dash: [], round: false }];
  return { board, frame: frames.map((f) => ({ ...f, width: n2(f.width), dash: f.dash.map(n2) })) };
}

/** The same board as one SVG picture. */
export function boardSvg(w: number, h: number, u: number, frame: SignFrame | number, color: string, gold: string): string {
  const b = boardPaths(w, h, u, frame);
  const lines = b.frame.map((f) => `<path d="${f.d}" fill="none" stroke="${gold}" stroke-width="${f.width}"${f.dash.length ? ` stroke-dasharray="${f.dash.join(" ")}"` : ""}${f.round ? ' stroke-linecap="round"' : ""}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${b.board}" fill="${color}"/>${lines}</svg>`;
}
