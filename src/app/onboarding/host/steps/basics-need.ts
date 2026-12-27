import type { HostDraft } from "@/lib/onboarding/local";

export type BasicsNeed = "kind" | "other" | "name" | "tower";

/** What screen 2 still needs, first thing first; null = done. */
export function basicsNeed(d: HostDraft): BasicsNeed | null {
  return !d.category ? "kind" : d.category === "other" && !d.categoryOther.trim() ? "other" : !d.name.trim() ? "name" : d.location === "tower" && !d.tower ? "tower" : null;
}
