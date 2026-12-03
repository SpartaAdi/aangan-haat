/** Seats left = capacity − (trial + active), never below 0 (ARCHITECTURE §6 `seatsLeft`). Mirrors public_page. */
export function seatsLeft(capacity: number, live: number): number {
  return Math.max(capacity - live, 0);
}
export const isFull = (capacity: number, live: number) => live >= capacity;
export const LIVE_STATUSES = ["trial", "active"] as const;
