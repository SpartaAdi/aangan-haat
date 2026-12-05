/** Seats left = capacity − seats taken, never below 0 (ARCHITECTURE §6 `seatsLeft`). Since S6a "taken" is the busiest day (lib/attendance/rules `seatsLeftPerDay`); mirrors SQL seats_left / public_page. */
export function seatsLeft(capacity: number, live: number): number {
  return Math.max(capacity - live, 0);
}
export const isFull = (capacity: number, live: number) => live >= capacity;
export const LIVE_STATUSES = ["trial", "active"] as const;
