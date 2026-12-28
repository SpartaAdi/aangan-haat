import { isTower } from "@/lib/society";
import { INTERESTS, KID_AGE_BANDS, type Interest, type KidAgeBand } from "./catalog";
import { RESIDENT_KEY, pick, read, write } from "./store";

export type ResidentAnswers = { tower: string | null; interests: Interest[]; ages: KidAgeBand[]; noKids: boolean };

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

export const loadResident = (): ResidentAnswers => parseResident(read(RESIDENT_KEY));
export const saveResident = (a: ResidentAnswers) => write(RESIDENT_KEY, a);
