import { speechCtor } from "./SearchExtras";

/** One phrase from the browser's speech recognition, or null (denied, silence, error, 8 s). Loaded only on tap. */
export function listen(lang: string): Promise<string | null> {
  const Ctor = speechCtor();
  if (!Ctor) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    };
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => finish(e.results[0]?.[0]?.transcript?.trim().slice(0, 80) || null);
    r.onerror = () => finish(null);
    r.onend = () => finish(null);
    const timer = setTimeout(() => {
      r.abort();
      finish(null);
    }, 8000);
    try {
      r.start();
    } catch {
      finish(null);
    }
  });
}
