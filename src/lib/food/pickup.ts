import type { FoodOrder } from "./load";

/**
 * R2a · When an order is picked up is her own free text ("5 PM", "शाम 5 बजे"). It is only read to put the orders in
 * order and side by side; the words on the screen stay hers. Minutes since midnight, or null when there is no time in it.
 */
export function pickupMinutes(note: string | null): number | null {
  if (!note) return null;
  const m = /(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m|p\.?m)?/i.exec(note.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)));
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  const half = m[3]?.[0]?.toLowerCase();
  const morning = half === "a" || (!half && /morning|subah|सुबह/i.test(note));
  const later = half === "p" || (!half && /evening|night|noon|shaam|raat|dopahar|शाम|रात|दोपहर/i.test(note));
  if (morning) h = h % 12;
  // "5" alone is the afternoon: nobody picks up an order at five in the morning. "8" to "12" stay as written.
  else if ((later && h < 12) || (!later && h >= 1 && h <= 7)) h += 12;
  return h * 60 + min;
}

export type PickupGroup = { key: string; time: string | null; at: number | null; orders: FoodOrder[]; make: { name: string; qty: number }[] };

/** What to make for some orders, each dish once with its total. */
export function toMake(orders: Pick<FoodOrder, "lines">[]): { name: string; qty: number }[] {
  const sum = new Map<string, number>();
  for (const o of orders) for (const l of o.lines) sum.set(l.name, (sum.get(l.name) ?? 0) + l.qty);
  return [...sum].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}

/** The day's orders by pickup time, earliest first; the ones without a time last. */
export function byPickup(orders: FoodOrder[]): PickupGroup[] {
  const groups = new Map<string, PickupGroup>();
  for (const o of orders) {
    const note = o.pickup_note?.trim() || null;
    const at = pickupMinutes(note);
    const key = at !== null ? String(at) : (note?.toLowerCase() ?? "");
    const g = groups.get(key) ?? { key, time: note, at, orders: [], make: [] };
    g.orders.push(o);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, make: toMake(g.orders) }))
    .sort((a, b) => (a.at ?? 9999) - (b.at ?? 9999) || Number(a.time === null) - Number(b.time === null) || a.key.localeCompare(b.key));
}

export type RegularOrder = { id: string; name: string; tower: string; flat: string | null; pickup_note: string | null; qty: Record<string, number>; what: string };
export type OrderBefore = {
  id: string;
  customer_name: string;
  customer_flat: string | null;
  pickup_note: string | null;
  tower: { code: string } | null;
  lines: { menu_item_id: string | null; item_name: string; qty: number }[];
};

/**
 * ★9 · Regular customers as names: whoever ordered at least twice, with the newest order "as last time". Newest first in,
 * the most frequent first out. Items no longer on the menu are left out; an order with none left is nobody's "as last time".
 */
export function regulars(before: OrderBefore[], menu: Set<string>, most = 6): RegularOrder[] {
  const seen = new Map<string, { n: number; first: number; order: RegularOrder | null }>();
  before.forEach((o, i) => {
    if (!o.tower) return;
    const key = `${o.customer_name.trim().toLowerCase()}|${o.tower.code}|${o.customer_flat ?? ""}`;
    const s = seen.get(key) ?? { n: 0, first: i, order: null };
    s.n += 1;
    if (!s.order) {
      const lines = o.lines.filter((l) => l.menu_item_id && menu.has(l.menu_item_id));
      if (lines.length)
        s.order = {
          id: o.id,
          name: o.customer_name,
          tower: o.tower.code,
          flat: o.customer_flat,
          pickup_note: o.pickup_note,
          qty: Object.fromEntries(lines.map((l) => [l.menu_item_id!, l.qty])),
          what: lines.map((l) => `${l.qty} × ${l.item_name}`).join(", "),
        };
    }
    seen.set(key, s);
  });
  return [...seen.values()]
    .filter((s) => s.n >= 2 && s.order)
    .sort((a, b) => b.n - a.n || a.first - b.first)
    .slice(0, most)
    .map((s) => s.order!);
}
