import { useTranslations } from "next-intl";
import { dismissToast, notify } from "./toast";

/** S10e Part C1: after this long with no answer, the screen says so (Aditya, Q2: 8 s). */
export const SLOW_MS = 8_000;

export type SlowWords = { slow: string; retry: string };

/** The two words, from `common` (EN + HI). */
export function useSlowWords(): SlowWords {
  const t = useTranslations("common");
  return { slow: t("slow"), retry: t("tryAgain") };
}

/**
 * S10e Part C1 · the shared helper for a server action or fetch: if the answer takes longer than 8 s, one toast says
 * "Taking longer than usual." with **Try again**. Try again reloads the screen (it re-reads what really happened);
 * it never sends the action a second time, because the first one may still land. Offline: nothing here; the screen's
 * own offline message ("Not sent · Retry") stays in charge. The promise itself is returned untouched.
 */
export function slowGuard<T>(p: Promise<T>, words: SlowWords, ms: number = SLOW_MS): Promise<T> {
  if (typeof window === "undefined") return p;
  const id = `slow-${Math.random().toString(36).slice(2)}`;
  let shown = false;
  const timer = window.setTimeout(() => {
    if (!navigator.onLine) return;
    shown = true;
    void notify(words.slow, { id, duration: Number.POSITIVE_INFINITY, action: { label: words.retry, onClick: () => window.location.reload() } });
  }, ms);
  const done = () => {
    window.clearTimeout(timer);
    if (shown) void dismissToast(id);
  };
  p.then(done, done);
  return p;
}
