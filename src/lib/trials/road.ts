/**
 * R3a · the way from a host's page through sign-in and back. `?trial=1` (also in every older link) opens the trial sheet;
 * `?trial=send` says that a filled-in request waits on this phone (src/lib/trials/kept.ts). The address never says what
 * is in it. Pure: used by the server and the phone.
 */
const ROAD = /^\/p\/([A-Za-z0-9]{4,16})(?:\/[a-z0-9-]{0,80})?\?trial=(1|send)$/;

export type TrialRoad = { code: string; page: string; waits: boolean };

export function trialRoad(next: unknown): TrialRoad | null {
  const m = typeof next === "string" ? ROAD.exec(next) : null;
  return m ? { code: m[1]!, page: m[0].slice(0, m[0].indexOf("?")), waits: m[2] === "send" } : null;
}

/** Where someone goes who can't send yet: a visitor signs in; an account adds what is missing (mobile, or a step left open). */
export const trialWay = (page: string, how: "1" | "send", signedIn: boolean): string =>
  `${signedIn ? "/trial/mobile" : "/signin"}?next=${encodeURIComponent(`${page}?trial=${how}`)}`;
