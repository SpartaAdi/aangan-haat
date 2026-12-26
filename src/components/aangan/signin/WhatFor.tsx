import { getTranslations } from "next-intl/server";

/** Where each road into sign-in comes from. Only the first word of our own address decides; anything else says nothing. */
const ROADS = { trial: "trial", event: "event", activities: "classes", join: "join", tiffin: "tiffin", waitlist: "waitlist", saved: "saved" } as const;

export const roadOf = (next: string): (typeof ROADS)[keyof typeof ROADS] | null => {
  const first = next.split(/[/?#]/)[1] ?? "";
  return Object.hasOwn(ROADS, first) ? ROADS[first as keyof typeof ROADS] : null;
};

/** R1 · "What you were doing", one quiet line above the sign-in question, so nobody wonders why they are asked. */
export async function WhatFor({ next }: { next: string }) {
  const road = roadOf(next);
  if (!road) return null;
  const t = await getTranslations("signin.for");
  return <p className="mt-4 -mb-2 break-words text-small font-semibold text-brand" data-testid="signin-for">{t(road)}</p>;
}
