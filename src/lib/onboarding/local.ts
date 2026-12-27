/**
 * What a phone kept before sign-in goes into the account: resident_prefs / business, by /signin (DESIGN.md §5.3, §5.4).
 * Every sign-in screen carries this file, so the lists that check the answers stay out of it (resident.ts, draft.ts).
 */
import { forgetTrial, keptTrial } from "@/lib/trials/kept";
import { trialRoad } from "@/lib/trials/road";
import type { HostDraft } from "./draft";
import { SETUP_PATH } from "./setup-path";
import { HOST_KEY, RESIDENT_KEY, clearKey, read, write } from "./store";

export { HOST_KEY, RESIDENT_KEY };

/** The tower someone named on this phone, as a resident or for their page; whatever the storage holds, a short text. */
export function towerOnPhone(): string {
  for (const key of [RESIDENT_KEY, HOST_KEY]) {
    const tower = (read(key) as { tower?: unknown } | null)?.tower;
    if (typeof tower === "string" && tower.length <= 4) return tower;
  }
  return "";
}

/** The tower was chosen on the name screen: the one remembered from before no longer counts. */
export function dropTower() {
  const was = read(RESIDENT_KEY) as { tower?: unknown } | null;
  if (was?.tower) write(RESIDENT_KEY, { ...was, tower: null });
}

/** Was the page on this phone whole enough for the server to save it? The same rule as isDraftComplete (draft.ts). */
function draftSaved(): boolean {
  const d = read(HOST_KEY) as Partial<HostDraft> | null;
  return !!d?.type && !!d.category && !!String(d.name ?? "").trim() && (d.category !== "other" || !!String(d.categoryOther ?? "").trim()) && (d.location === "clubhouse" || !!d.tower);
}

/**
 * What the phone kept, sent with each sign-in step so the server can finish in one trip. Never the waiting trial request
 * (src/lib/trials/kept.ts): it holds a child's name, and nobody has agreed to anything yet.
 */
export function localAnswers(): { resident: unknown; draft: unknown; textSize: "normal" | "large" } {
  return {
    resident: read(RESIDENT_KEY),
    draft: read(HOST_KEY),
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
  if (to === "/host" || to?.startsWith(SETUP_PATH) || (road && draftSaved())) clearKey(HOST_KEY);
  if (!to || to.startsWith("/signin")) return;
  clearKey(RESIDENT_KEY);
  if (!road?.waits || keptTrial()?.code !== road.code) forgetTrial();
}
