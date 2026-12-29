"use client";

import { dropPhoto, keptPhotos, mayHavePhotos, type KeptPhoto } from "@/lib/onboarding/photos";
import { photoStart, photoSubmit } from "@/app/host/actions";

/**
 * R4a · Photos that wait on this phone → the page they were picked for, one after the other (two at a time can both pass
 * the "at most 6" question). A photo leaves the phone only when the server has it, or has said it can never take it.
 * There is one sender for the whole app, so moving to the next screen neither stops it nor starts it twice.
 */
export type PhotoProblem = "six" | "same" | "sameRejected" | "busy" | "paused" | "failed";
export type Sending = { now: number; total: number; waiting: number; problem: PhotoProblem | null; /** How many arrived in the last round, and which round that was. */ sent: number; round: number };

const IDLE: Sending = { now: 0, total: 0, waiting: 0, problem: null, sent: 0, round: 0 };
let state = IDLE;
let running: Promise<number> | null = null;
const heard = new Set<() => void>();
const set = (next: Partial<Sending>) => {
  state = { ...state, ...next };
  heard.forEach((f) => f());
};
export const sendingNow = () => state;
export const sendingIdle = () => IDLE;
export function onSending(cb: () => void) {
  heard.add(cb);
  return () => void heard.delete(cb);
}

const PUT = { method: "PUT", headers: { "content-type": "image/jpeg", "x-upsert": "false" } };
/** Photos that were tried before: the server may have the photo although its answer got lost. */
const tried = new Set<string>();

/** null = gone from the phone; "failed" and "busy" keep it. */
async function one(p: KeptPhoto): Promise<PhotoProblem | null> {
  const again = tried.has(p.id);
  tried.add(p.id);
  const s = await photoStart(p.hash, p.draft);
  if (!s.ok) {
    if (s.problem === "same" || s.problem === "same_rejected" || s.problem === "six") {
      await dropPhoto(p.id);
      return s.problem === "six" ? "six" : again && s.problem === "same" ? null : s.problem === "same" ? "same" : "sameRejected";
    }
    return s.problem === "busy" || s.problem === "paused" ? s.problem : "failed";
  }
  const jpeg = (b: ArrayBuffer) => new Blob([b], { type: "image/jpeg" });
  const [a, b] = await Promise.all([fetch(s.largeUrl, { ...PUT, body: jpeg(p.large) }), fetch(s.smallUrl, { ...PUT, body: jpeg(p.small) })]);
  if (!a.ok || !b.ok || !(await photoSubmit(s.photoId, p.width, p.height)).ok) return "failed";
  await dropPhoto(p.id);
  return null;
}

/** Sends what waits for these pages. Returns how many arrived. */
export function sendPhotos(pages: string[]): Promise<number> {
  if (running) return running.then(() => sendPhotos(pages));
  if (!mayHavePhotos()) return Promise.resolve(0);
  running = (async () => {
    let sent = 0;
    let problem: PhotoProblem | null = null;
    const list = (await Promise.all(pages.map(keptPhotos))).flat();
    for (const [i, p] of list.entries()) {
      set({ now: i + 1, total: list.length, waiting: list.length - i, problem: null });
      const r = await one(p).catch((): PhotoProblem => "failed");
      if (r) problem = r;
      else sent++;
      // No connection, or too many today: the rest waits too.
      if (r === "failed" || r === "busy" || r === "paused") break;
    }
    const waiting = (await Promise.all(pages.map(keptPhotos))).flat().length;
    set({ now: 0, total: 0, waiting, problem, sent, round: state.round + 1 });
    return sent;
  })().finally(() => {
    running = null;
  });
  return running;
}
