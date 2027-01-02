import { claim } from "@/lib/prompts/queue";
import { messagesComing } from "@/lib/toast";

/** A finger that was on its way to "Undo" when the line went must not meet the sheet. */
export const AFTER_UNDO_MS = 800;
/**
 * F4: the Undo of a finished class now stays in Mark attendance's own bar, so back on Today there is no line to wait
 * for. The question still rests as long as that line used to stay: a host who goes straight on to Fees never meets it.
 */
export const REST_MS = 5000;
const LOOK_MS = 100;

/** Is a line like "Off. Nothing is deleted. · Undo" on the screen, or still on its way there (its code loads with the first
 *  one)? F4: the Undo of a payment or a mark is a part of its screen now ([data-undo]); while one is there, it waits too. */
const lineThere = () => messagesComing() > 0 || !!document.querySelector("[data-sonner-toast], [data-undo]");

/**
 * ★ R4b-b · Calls `then` once no such line has been there for a moment. Never when the host touched something or left
 * meanwhile (`busy`): then nothing is claimed, saved or counted, and a later job may bring the question.
 */
export function whenQuiet(busy: AbortSignal, then: () => void): void {
  let since = Date.now() + REST_MS;
  const look = setInterval(() => {
    if (busy.aborted) return clearInterval(look);
    if (lineThere()) return void (since = Date.now());
    if (Date.now() - since < AFTER_UNDO_MS) return;
    clearInterval(look);
    if (navigator.onLine && claim("tools", "reminder")) then();
  }, LOOK_MS);
}
