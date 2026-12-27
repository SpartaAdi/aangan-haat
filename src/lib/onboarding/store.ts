/**
 * What someone answered before signing in stays on their phone (DESIGN.md §5.3, §5.4). Every read and write is guarded:
 * storage can be missing (private mode) and the flows must still work. Kept apart from what is made of it (resident.ts,
 * draft.ts, local.ts), so a screen carries only the part it uses.
 */
import { writeStored } from "./useStored";

export const RESIDENT_KEY = "aangan.resident.v1";
export const HOST_KEY = "aangan.hostDraft.v1";

export function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}
export function write(key: string, value: unknown) {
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

export const pick = <T extends string>(list: readonly T[], value: unknown): T[] =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is T => (list as readonly string[]).includes(v as string)))] : [];
