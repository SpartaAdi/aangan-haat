/**
 * Tulip Violet, Sector 69, Gurugram — the one society Aangan Haat serves.
 * Towers A1–A6 and B1–B24 (30). Seeded into the `tower` table in S2; kept here for the picker.
 */
export const BLOCKS = { A: 6, B: 24 } as const;
export type Block = keyof typeof BLOCKS;

export const TOWERS: string[] = (Object.keys(BLOCKS) as Block[]).flatMap((b) =>
  Array.from({ length: BLOCKS[b] }, (_, i) => `${b}${i + 1}`),
);

export function isTower(code: string): boolean {
  return TOWERS.includes(code);
}

export function towersInBlock(block: Block): string[] {
  return TOWERS.filter((t) => t.startsWith(block));
}
