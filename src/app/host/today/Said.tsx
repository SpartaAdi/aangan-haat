"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { SaidItem } from "./SaidRows";

// R2b · only a host with a "says paid" line downloads the code for it.
const Rows = dynamic(() => import("./SaidRows").then((m) => m.SaidRows));

/**
 * F4 · once there, it stays: when the last "says paid" is answered the card goes, but "Kabir · ₹1,500 paid in cash",
 * its Undo and the note must stay. So this has its place on Today always, and draws nothing until a line waits.
 */
export function Said({ items }: { items: SaidItem[] }) {
  const [was, keep] = useState(items.length > 0);
  if (items.length > 0 && !was) keep(true);
  return was ? <Rows items={items} /> : null;
}
