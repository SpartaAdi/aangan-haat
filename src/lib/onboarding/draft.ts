/** The page someone is setting up, as their phone keeps it until it is saved in their account (R4a). */
import { isTower } from "@/lib/society";
import type { HostAnswers } from "@/lib/host/state-keys";
import { AUDIENCE, BUSINESS_TYPES, isCategory, type AudienceBand, type BusinessType } from "./catalog";
import { loadResident } from "./resident";
import { emptyFirst, firstNeeds, parseAnswers, parseFirst, stateMissing, type SetupFirst } from "./setup";
import { HOST_KEY, pick, read, write } from "./store";

export type HostDraft = {
  id: string;
  type: BusinessType | null;
  category: string | null;
  categoryOther: string;
  name: string;
  /** True while the name is still our suggestion (we can add their first name after sign-in). */
  nameIsSuggested: boolean;
  location: "tower" | "clubhouse";
  tower: string | null;
  audience: AudienceBand[];
  /** R4a: the first batch or first item, and the Host states lines, as answered so far. */
  first: SetupFirst;
  answers: HostAnswers;
};

export function parseHostDraft(value: unknown): HostDraft | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string" || !/^[0-9a-f-]{36}$/i.test(v.id)) return null;
  const type = (BUSINESS_TYPES as readonly string[]).includes(v.type as string) ? (v.type as BusinessType) : null;
  const category = type && typeof v.category === "string" && isCategory(type, v.category) ? v.category : null;
  const audience = pick([...AUDIENCE, "everyone"] as const, v.audience);
  return {
    id: v.id,
    type,
    category,
    categoryOther: typeof v.categoryOther === "string" ? v.categoryOther.slice(0, 40) : "",
    name: typeof v.name === "string" ? v.name.slice(0, 60) : "",
    nameIsSuggested: v.nameIsSuggested !== false,
    location: v.location === "clubhouse" ? "clubhouse" : "tower",
    tower: typeof v.tower === "string" && isTower(v.tower) ? v.tower : null,
    audience: audience.includes("everyone") ? ["everyone"] : audience.length ? audience : ["everyone"],
    first: parseFirst(v.first),
    answers: parseAnswers(v.answers),
  };
}

export const loadHostDraft = (): HostDraft | null => parseHostDraft(read(HOST_KEY));
export const saveHostDraft = (d: HostDraft) => write(HOST_KEY, d);

/** `accountTower`: a signed-in person's own tower, which is no longer kept on the phone. */
export function newHostDraft(accountTower: string | null = null): HostDraft {
  return {
    id: crypto.randomUUID(),
    type: null,
    category: null,
    categoryOther: "",
    name: "",
    nameIsSuggested: true,
    location: "tower",
    tower: loadResident().tower ?? accountTower,
    audience: ["everyone"],
    first: emptyFirst,
    answers: {},
  };
}

/** A draft is complete enough to save once type, category, name and place are set. */
export function isDraftComplete(d: HostDraft | null): d is HostDraft & { type: BusinessType; category: string } {
  if (!d || !d.type || !d.category || !d.name.trim()) return false;
  if (d.category === "other" && !d.categoryOther.trim()) return false;
  if (d.location === "tower" && !d.tower) return false;
  return true;
}

/** Where a saved draft opens: the first of the five screens that isn't done. Photos can wait, so once a Host states line is answered they are behind. */
export function openAt(d: HostDraft | null): 1 | 2 | 3 | 4 | 5 {
  if (!d?.type) return 1;
  if (!isDraftComplete(d)) return 2;
  return firstNeeds(d.type, d.first) ? 3 : Object.keys(d.answers).length ? 5 : 4;
}

/** Everything the five screens ask is answered: on to sign-in, or to the saved page. */
export const readyToSave = (d: HostDraft | null): boolean => isDraftComplete(d) && !firstNeeds(d.type, d.first) && !stateMissing(d.type, d.answers);
