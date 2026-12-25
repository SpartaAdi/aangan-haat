import type { ComponentType } from "react";

/**
 * R1 · for a part that loads by itself in the background and that nobody is waiting for (a reminder card, "seen"):
 * if its file can't be fetched, it is simply not there. Without this, one lost file replaces the whole screen with
 * "This screen didn't open", for example Mark attendance in a lift.
 */
export const optional = <P>(part: Promise<ComponentType<P>>): Promise<ComponentType<P>> => part.catch(() => () => null);
