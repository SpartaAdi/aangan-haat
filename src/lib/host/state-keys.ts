import type { BusinessType } from "@/lib/onboarding/catalog";

/** "Host states": the fixed list, and which lines a kind of page is asked. */
export const HOST_STATE_KEYS = ["smoke_free", "pets", "air_purifier", "camera", "first_aid", "separate_area", "parents_watch"] as const;
export type HostStateKey = (typeof HOST_STATE_KEYS)[number];
/** Yes / No per item (Aditya, 2 Dec): neighbours see both answers. */
export type HostAnswers = Partial<Record<HostStateKey, boolean>>;

/** Which "Host states" items a page type is asked (same rule as private.host_state_keys in SQL). */
export function hostStateKeysFor(type: BusinessType): HostStateKey[] {
  return type === "class" || type === "event" ? [...HOST_STATE_KEYS] : ["smoke_free", "pets", "air_purifier", "camera"];
}
