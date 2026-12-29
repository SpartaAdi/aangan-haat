import { asked, may, read, write, type Memory } from "./queue";

/** The next tip comes after 15 days, whatever happened to this one (PLAN.md §12, place 5). */
export const TIP_REST_DAYS = 15;
const REST = TIP_REST_DAYS * 86_400_000;

/**
 * R4b · May a tip stand on Today? Only when nothing else has this visit's place and the last tip is 15 days old. Once it
 * has the place it stays for the visit, also when she looks at another screen and comes back, until "OK" (`closed`).
 * It remembers what the other cards remember (Privacy › On your phone: when we last asked you something, which cards you
 * closed), nothing more: not which tip it was.
 */
export function tipTurn(m: Memory, now: number): { show: boolean; m: Memory } {
  if (m.asked === "tip" && (m.quiet ?? 0) > now) return { show: !m.no.tip?.[0], m };
  if (!may(m, "tip", now)) return { show: false, m };
  return { show: true, m: { ...asked(m, "tip", now), no: { ...m.no, tip: [0, now + REST] } } };
}

export function claimTip(): boolean {
  const before = read();
  const { show, m } = tipTurn(before, Date.now());
  write(before, m);
  return show;
}

/** "OK": away for this visit. The 15 days began when it was shown. */
export function closeTip(): void {
  const m = read();
  write(m, { ...m, no: { ...m.no, tip: [1, m.no.tip?.[1] ?? Date.now() + REST] } });
}
