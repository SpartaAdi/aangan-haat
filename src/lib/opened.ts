import { indiaToday } from "@/lib/attendance/rules";

/**
 * R2b · for which parents WhatsApp was opened today, so that "Remind all" goes on where the host stopped, also after the
 * phone has closed the app, and "Opened ✓" stands at an absent child's parent. On this phone only, never sent to us
 * (Privacy › "On your phone"). Ids of fees and of absences, never a name, a number or an amount. Gone the next day in
 * India and at sign-out: `tidyOpened` runs on every screen (src/lib/visit.ts).
 */
const KEY = "aangan.opened";
/** Until R2b "Opened ✓" had one key per class and day, and nothing ever deleted them. */
const OLD = "aangan.told.";
const EVENT = "aangan-opened";
/** Set by the server at sign-out, so this phone forgets even if no script ran on that screen; the next screen clears it. */
export const SIGNED_OUT_COOKIE = "aangan_out";

/** Where storage is switched off it holds while the app is open, no longer. */
let memory = "";

function raw(): string {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

/** Today's ids. Anything from another day counts as nothing. */
export function openedToday(text = raw()): string[] {
  try {
    const v = JSON.parse(text) as { day?: unknown; ids?: unknown };
    return v.day === indiaToday() && Array.isArray(v.ids) ? v.ids.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function keep(ids: string[]) {
  const text = ids.length ? JSON.stringify({ day: indiaToday(), ids }) : "";
  memory = "";
  try {
    if (text) window.localStorage.setItem(KEY, text);
    else window.localStorage.removeItem(KEY);
  } catch {
    memory = text;
  }
  window.dispatchEvent(new Event(EVENT));
}

export const rememberOpened = (id: string) => keep([...new Set([...openedToday(), id])]);
/** Start again: these are open once more. */
export const forgetOpened = (ids: string[]) => keep(openedToday().filter((id) => !ids.includes(id)));

/** Yesterday's ids, everything after a sign-out, and what older versions left behind. */
export function tidyOpened(): void {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(OLD)) window.localStorage.removeItem(k);
    }
  } catch {
    // Nothing is stored where storage is switched off.
  }
  const out = document.cookie.split("; ").includes(`${SIGNED_OUT_COOKIE}=1`);
  if (out) document.cookie = `${SIGNED_OUT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  if (out || (raw() && !openedToday().length)) keep([]);
}

/** For useSyncExternalStore: the stored text, and when it changes. */
export const openedText = raw;
export function onOpened(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}
