import type { BusinessType } from "@/lib/onboarding/catalog";

/**
 * F2 · the drawings on a sign. Each is a few brush lines on a 48 × 48 board, drawn with one round stroke and no fill, so
 * that the page (SVG), the share picture (SVG inside the picture) and the poster (canvas) paint it from the same lines.
 * Only things, never a person.
 */
const ring = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

export const EMBLEMS = {
  // Ankle bells on their cord.
  bells: ["M4 11Q24 25 44 11", ring(9.5, 19.5, 3.6), ring(16.8, 23, 3.6), ring(24, 24.2, 3.6), ring(31.2, 23, 3.6), ring(38.5, 19.5, 3.6), "M9.5 15.9v-1.6M16.8 19.4v-1.8M24 20.6v-2.4M31.2 19.4v-1.8M38.5 15.9v-1.6", "M15 33q9 5 18 0"],
  // Tabla: the pair of drums.
  tabla: [oval(15, 17, 8, 3.2), "M7 17v11q0 9 8 9t8-9V17", oval(15, 17, 2.8, 1.1), oval(34, 23, 8.5, 3.4), "M25.5 23v6q0 9 8.5 9t8.5-9v-6", oval(34, 23, 3, 1.2)],
  // A painter's palette.
  palette: ["M24 7C13.5 7 6 14.5 6 24s7 16 15.5 16c3.4 0 4.6-2.2 3.6-4.8-1.1-3 .8-5.2 4.2-5.2H34c5 0 8-3.4 8-8.5C42 13.5 34.5 7 24 7Z", ring(15, 21, 2), ring(21.5, 14.5, 2), ring(30, 14.5, 2), ring(35.5, 21, 2)],
  // An open book.
  book: ["M24 14C19.5 10.8 12.8 10 6.5 12v24c6.3-2 13-1.2 17.5 2 4.5-3.2 11.2-4 17.5-2V12c-6.3-2-13-1.2-17.5 2Z", "M24 14v24", "M11.5 19q4-.8 7.5 1M11.5 25q4-.8 7.5 1M29 20q3.5-1.8 7.5-1M29 26q3.5-1.8 7.5-1"],
  // A chess pawn.
  pawn: [ring(24, 13, 5.5), "M17.5 23h13", "M20 23c.4 6-2.4 9.5-5.5 14h19c-3.1-4.5-5.9-8-5.5-14", "M12.5 41h23"],
  // A lotus.
  lotus: ["M24 9c5.5 6.5 5.5 15 0 23-5.5-8-5.5-16.5 0-23Z", "M24 32c-8.5-.5-13.5-6.5-14.5-15.5 6 .6 10 4 12 9.5", "M24 32c8.5-.5 13.5-6.5 14.5-15.5-6 .6-10 4-12 9.5", "M24 32c-7.5 2.5-14.5.5-19.5-5.5 3-1.4 5.8-1.7 8.4-1", "M24 32c7.5 2.5 14.5.5 19.5-5.5-3-1.4-5.8-1.7-8.4-1", "M15 39h18"],
  // A tiffin carrier: three boxes in their frame.
  tiffin: ["M11 40V17c0-7 5-10.5 13-10.5S37 10 37 17v23", "M15.5 16.5h17v7.5h-17ZM15.5 24h17v7.5h-17ZM15.5 31.5h17V39h-17Z", "M20.5 6.8q3.5-3.6 7 0"],
  // A cake with one candle.
  cake: ["M8 39h32", "M11.5 39V27h25v12", "M11.5 32.5q3.1 3 6.250 0t6.250 0 6.250 0 6.250 0", "M16 27v-5.5h16V27", "M24 21.5V15", "M24 8.5c2.6 2.6 2.6 4.6 0 6.5-2.6-1.9-2.6-3.9 0-6.5Z"],
  // Laddoos on a plate.
  laddoo: [ring(16.5, 26, 6), ring(31.5, 26, 6), ring(24, 14.5, 6), "M6 34q18 9 36 0", "M14.5 24.5h.1M18.5 27.5h.1M29.5 24.5h.1M33.5 27.5h.1M22 13h.1M26 16h.1"],
  // A pickle jar with its cloth-tied lid.
  jar: ["M18 8h12v5H18Z", "M17.5 13c-5 2.8-6.5 7-6.5 12v7c0 5 3 8 7.5 8h11c4.5 0 7.5-3 7.5-8v-7c0-5-1.5-9.2-6.5-12", "M11 24.5h26", "M20 31h8"],
  // A kadhai on the flame, steam rising.
  kadhai: ["M9 23h30c0 9-6.5 15-15 15S9 32 9 23Z", "M9 23H5.5M39 23h3.5", "M18 41h12", "M18 17q-2.2-2.6 0-5.2t0-5.2M24 17q-2.2-2.6 0-5.2t0-5.2M30 17q-2.2-2.6 0-5.2t0-5.2"],
  // Scissors.
  scissors: [ring(13.5, 35, 5), ring(34.5, 35, 5), "M16.5 31 33.5 7", "M31.5 31 14.5 7", "M24 20.3h.1"],
  // A mehendi paisley.
  paisley: ["M31 5c-1 4.5-5 6-9.5 8.5C14.5 17.4 10 22 10 28.5 10 35.8 15.8 41 23 41s13-5 13-12c0-5.5-4-9.5-9-9.5-4.4 0-7.5 3-7.5 7 0 3.4 2.4 5.8 5.5 5.8 2.5 0 4.2-1.7 4.2-3.8", "M37 8h.1M40.5 14h.1M41 21h.1"],
  // A hand mirror.
  mirror: [oval(24, 17.5, 10.5, 12.5), oval(24, 17.5, 7, 9), "M22 30v9.5a2 2 0 0 0 4 0V30", "M20.5 13q1.2-2.6 3.5-3.2"],
  // A paw.
  paw: ["M24 23c-5.5 0-10.5 5.5-10.5 10.5 0 4.5 4.5 6 10.5 6s10.5-1.5 10.5-6C34.5 28.5 29.5 23 24 23Z", oval(11.5, 20.5, 3.2, 4.2), oval(19.5, 12.5, 3.2, 4.2), oval(28.5, 12.5, 3.2, 4.2), oval(36.5, 20.5, 3.2, 4.2)],
  // A diya with its flame.
  diya: ["M7 26h34c-1.5 8.5-7.5 13-17 13S8.5 34.5 7 26Z", "M24 7c4.2 5 6 8 6 10.5a6 6 0 0 1-12 0C18 15 19.8 12 24 7Z", "M3.5 26H7M41 26h3.5"],
  // A jhumka earring.
  jhumka: ["M24 5v5.5", ring(24, 13, 2.5), "M13.5 26.5a10.5 10.5 0 0 1 21 0Z", "M24 15.5v.5", ring(16, 32, 2.3), ring(24, 33.5, 2.3), ring(32, 32, 2.3), "M24 37v4"],
  // A plant in its pot.
  plant: ["M14.5 30h19l-2.2 11H16.7Z", "M24 30V16", "M24 23c-6.5 0-10.5-4-10.5-10.5C20 12.5 24 16.5 24 23Z", "M24 18.5C24 12 28 8 34.5 8c0 6.5-4 10.5-10.5 10.5Z"],
  // A gift with its bow.
  gift: ["M9.5 21h29v19h-29Z", "M6.5 14h35v7h-35Z", "M24 14v26", "M24 14c-4.5-8.5-12.5-6.5-9.5-1.5 1.4 2.3 5.5 2.5 9.5 1.5 4.5-8.5 12.5-6.5 9.5-1.5-1.4 2.3-5.5 2.5-9.5 1.5Z"],
  // A paper lantern with tassels.
  lantern: ["M24 4v5", "M17 9h14", "M17 9l-6 11 6 11h14l6-11-6-11", "M17 9l7 11-7 11M31 9l-7 11 7 11", "M17 31v8M24 31v11M31 31v8"],
  // A kite with its tail.
  kite: ["M24 4 37 19 24 35 11 19Z", "M24 4v31M11 19h26", "M24 35q-4.5 3-1.5 6t-1 4.5", "M19 40l3.5-2 .5 4Z"],
  // Balloons.
  balloons: [oval(17, 17, 7.5, 9.5), oval(32, 20, 6.5, 8.5), "M17 26.5q.5 7 6.5 15.5M32 28.5q-1.5 6.5-8.5 13.5", "M13.5 13q1.2-3.2 4-3.8"],
  // A winner's cup.
  cup: ["M15 8h18v9.5a9 9 0 0 1-18 0Z", "M15 11.5H9.5c0 6.5 2.5 9.5 6.8 9.8M33 11.5h5.5c0 6.5-2.5 9.5-6.8 9.8", "M24 26.5V34", "M19 34h10M16 40h16"],
  // Bunting on a string.
  bunting: ["M3.5 10Q24 22 44.5 10", "M8 12.5l3.5 9.5 4.5-7.2Z", "M18.5 16.3l2.5 9.7 5-6.8Z", "M29.5 17.5l4.5 8.5 2.8-9.8Z", "M37.5 14.5l5 6.5.5-9Z", "M14 34h.1M24 38h.1M34 34h.1"],
} as const satisfies Record<string, readonly string[]>;

export type EmblemKey = keyof typeof EMBLEMS;

/** The drawing for a kind of work; a kind without its own gets the one of its family. */
const BY_CATEGORY: Record<string, EmblemKey> = {
  dance: "bells",
  music: "tabla",
  art_craft: "palette",
  chess: "pawn",
  yoga_fitness: "lotus",
  tiffin: "tiffin",
  healthy_meals: "tiffin",
  cakes_bakes: "cake",
  snacks: "laddoo",
  festive_sweets: "laddoo",
  pickles: "jar",
  tailoring: "scissors",
  mehendi: "paisley",
  beauty: "mirror",
  pet_sitting: "paw",
  tutoring_1on1: "book",
  candles: "diya",
  jewellery: "jhumka",
  crafts_decor: "lantern",
  plants: "plant",
  gifts: "gift",
  playdate: "kite",
  birthday: "balloons",
  competition: "cup",
};
const BY_TYPE: Record<BusinessType, EmblemKey> = { class: "book", food: "kadhai", service: "scissors", made: "diya", event: "bunting" };

export function emblemFor(type: BusinessType, category: string | null | undefined): EmblemKey {
  return (category && Object.hasOwn(BY_CATEGORY, category) ? BY_CATEGORY[category] : undefined) ?? BY_TYPE[type];
}

/** The same drawing as one SVG, for the share picture. */
export function emblemSvg(key: EmblemKey, color: string, width = 2.4): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${EMBLEMS[key].map((d) => `<path d="${d}"/>`).join("")}</svg>`;
}
