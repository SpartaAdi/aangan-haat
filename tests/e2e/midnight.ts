/**
 * S-RLS Part 5 · "today" in India (IST, UTC+5:30), as the server and Postgres decide it. No Playwright import, so the
 * unit tests (vitest) can load this file too.
 */
export const IST_OFFSET_MIN = 330;

/** India's date (YYYY-MM-DD) at a given moment. */
export function istDay(nowMs: number = Date.now()): string {
  return new Date(nowMs + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10);
}

export const CROSSED_MIDNIGHT =
  "crossed midnight in India: re-run. This file set up 'today' before midnight IST and checked it after, " +
  "so the server's 'today' changed under the test. Not an app bug.";

/**
 * The message to fail with when a file's India date changed between set-up and the end of a failed test,
 * or null when it didn't (then the test's own error stands).
 */
export function midnightProblem(startDay: string | null, nowMs: number = Date.now()): string | null {
  if (!startDay) return null;
  const now = istDay(nowMs);
  return now === startDay ? null : `${CROSSED_MIDNIGHT} (set up on ${startDay}, now ${now})`;
}
