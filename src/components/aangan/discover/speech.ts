import { speechCtor } from "./SearchExtras";

type Rec = { abort(): void };
/** The one listener alive now (S10c: a second tap or a new search first ends the earlier one). */
let current: Rec | null = null;

/** Tap the mic again: stop listening now (the waiting listen() resolves with null). */
export function stop() {
  const r = current;
  current = null;
  try {
    r?.abort();
  } catch {}
}

/**
 * One phrase from the browser's speech recognition, or null (denied, silence, error, stopped, 8 s). Loaded when the
 * search box gets focus or the mic is pressed, so the tap itself creates and starts the listener: iPhone (WebKit)
 * may refuse a start() that runs after an await, and keeps the microphone until the old listener is ended
 * (S10c: the second use failed on Aditya's iPhone). Both are handled here.
 */
export function listen(lang: string): Promise<string | null> {
  stop();
  const Ctor = speechCtor();
  if (!Ctor) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const r = new Ctor();
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (current === r) current = null;
      // Release the microphone and the recogniser so the next tap starts clean.
      try {
        r.abort();
      } catch {}
      resolve(v);
    };
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => finish(e.results[0]?.[0]?.transcript?.trim().slice(0, 80) || null);
    r.onerror = () => finish(null);
    r.onend = () => finish(null);
    const timer = setTimeout(() => finish(null), 8000);
    current = r;
    try {
      r.start();
    } catch {
      finish(null);
    }
  });
}
