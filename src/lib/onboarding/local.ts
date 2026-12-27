/**
 * Onboarding answers kept on the phone until the person signs in (DESIGN.md §5.3, §5.4),
 * then synced to resident_prefs / business by /signin/finish. Every read and write is guarded:
 * storage can be missing (private mode) and the flows must still work.
 */
import { AUDIENCE, BUSINESS_TYPES, INTERESTS, KID_AGE_BANDS, isCategory, type AudienceBand, type BusinessType, type Interest, type KidAgeBand } from "./catalog";
import { isTower } from "@/lib/society";
import { forgetTrial, keptTrial } from "@/lib/trials/kept";
import { trialRoad } from "@/lib/trials/road";
import type { HostAnswers } from "@/lib/host/rules";
import { SETUP_PATH, emptyFirst, firstNeeds, parseAnswers, parseFirst, stateMissing, type SetupFirst } from "./setup";
import { writeStored } from "./useStored";

export type ResidentAnswers = { tower: string | null; interests: Interest[]; ages: KidAgeBand[]; noKids: boolean };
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

export const RESIDENT_KEY = "aangan.resident.v1";
export const HOST_KEY = "aangan.hostDraft.v1";
export const PREFS_TOAST_KEY = "aangan.prefsToastShown.v1";

export const emptyResident: ResidentAnswers = { tower: null, interests: [], ages: [], noKids: false };

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  writeStored(key, value);
}
export function clearKey(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("aangan-storage"));
}

const pick = <T extends string>(list: readonly T[], value: unknown): T[] =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is T => (list as readonly string[]).includes(v as string)))] : [];

/** Validates anything (local storage is user-controlled) into a clean ResidentAnswers. */
export function parseResident(value: unknown): ResidentAnswers {
  const v = (value ?? {}) as Record<string, unknown>;
  const noKids = v.noKids === true;
  return {
    tower: typeof v.tower === "string" && isTower(v.tower) ? v.tower : null,
    interests: pick(INTERESTS, v.interests),
    ages: noKids ? [] : pick(KID_AGE_BANDS, v.ages),
    noKids,
  };
}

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

export const loadResident = (): ResidentAnswers => parseResident(read(RESIDENT_KEY));
export const saveResident = (a: ResidentAnswers) => write(RESIDENT_KEY, a);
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

export function hasFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
export function setFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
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

function readRaw(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

/**
 * What the phone kept, sent with each sign-in step so the server can finish in one trip. Never the waiting trial request
 * (src/lib/trials/kept.ts): it holds a child's name, and nobody has agreed to anything yet.
 */
export function localAnswers(): { resident: unknown; draft: unknown; textSize: "normal" | "large" } {
  return {
    resident: readRaw(RESIDENT_KEY),
    draft: readRaw(HOST_KEY),
    textSize: document.documentElement.dataset.text === "large" ? "large" : "normal",
  };
}

/**
 * After sign-in lands on the host draft, the draft lives in the account, not on the phone. R3a: so do the resident's
 * answers once every sign-in screen is done. Left behind, one person's tower went into the account of whoever signed in
 * next on this phone. A trial request that waits on this phone belongs to whoever came from that trial to sign in; after
 * any other sign-in it is deleted.
 */
export function afterSignInStep(to: string | undefined) {
  const road = trialRoad(to);
  if (to === "/host" || to?.startsWith(SETUP_PATH) || (road && isDraftComplete(loadHostDraft()))) clearKey(HOST_KEY);
  if (!to || to.startsWith("/signin")) return;
  clearKey(RESIDENT_KEY);
  if (!road?.waits || keptTrial()?.code !== road.code) forgetTrial();
}
