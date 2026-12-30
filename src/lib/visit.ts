/**
 * R1 · small things about a visit that no screen has to wait for. The root layout loads this file after the screen is
 * up, so it costs no page its first load: the day counts, taps keep the visit open (one prompt per visit), the screen's
 * fixed name for "I'm stuck", and the count of "Need help?" taps. R2b: and what the phone must forget by now. R3a: and
 * whether a host's page was opened from a link or from inside the app. R5a: and a new day.
 */
import { getAnalytics } from "@/lib/adapters/analytics";
import { SIGNED_OUT_COOKIE, tidyOpened } from "@/lib/opened";
import { dropPhotos, tidyPhotos } from "@/lib/onboarding/photos";
import { forgetWords, tidyWords } from "@/lib/onboarding/words";
import { watchVisit } from "@/lib/prompts/queue";
import { tidyScreens } from "@/lib/saved-screens";
import { screenName } from "@/lib/screen-name";
import { passed } from "@/lib/trials/from";
import { tidyTrial } from "@/lib/trials/kept";

let watching = false;
/** India's day when the screen that stands here was drawn. */
let drawnOn = "";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/**
 * R5a · the app comes out of the pocket the next morning and still shows yesterday: "Today · Thu, 31 Dec" on the sheet, and
 * "Mark attendance" on Today led to yesterday's list. So a screen from another day asks for itself again. What is typed
 * or marked stays: this is the router's own refresh, never a reload.
 */
function newDay(): void {
  if (document.visibilityState !== "visible" || !navigator.onLine || drawnOn === today()) return;
  drawnOn = today();
  (window as { next?: { router?: { refresh(): void } } }).next?.router?.refresh();
}

export function arrived(pathname: string): void {
  drawnOn = today();
  // The problem screen reads it from here: every page carries that screen, so it can't bring the list of names itself.
  document.documentElement.dataset.screen = screenName(pathname);
  // R4a: photos and words of a page that isn't sent yet go at sign-out, and after 7 days. Asked before tidyOpened clears the mark.
  const out = document.cookie.split("; ").includes(`${SIGNED_OUT_COOKIE}=1`);
  if (out) forgetWords();
  else tidyWords();
  (out ? dropPhotos() : tidyPhotos()).catch(() => {});
  tidyOpened();
  tidyTrial();
  tidyScreens().catch(() => {}); // the mark stays, so the next screen tries again
  passed(pathname);
  if (watching) return;
  watching = true;
  watchVisit();
  document.addEventListener("visibilitychange", newDay);
  window.addEventListener("online", newDay);
  // "Need help?" on any screen (a plain link or a button, marked data-help) counts as help_opened + the screen's name.
  document.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.("[data-help]")) getAnalytics().track("help_opened", { screen: screenName(location.pathname) });
  });
}
