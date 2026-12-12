import { useEffect, useRef } from "react";

/**
 * S9d · Preload on intent. Code that opens on a tap (sheets, the Undo bar) starts downloading as soon as the person
 * shows they may need it, never on page load, so nothing is added to a screen's first load ("until idle, before
 * any tap", the 170 KB rule). If a preload fails (offline), the tap loads the code exactly as before.
 */
type Load = () => Promise<unknown>;
const run = (load: Load) => void load().catch(() => {});
const OPTS = { capture: true, passive: true } as const;

/** The first touch or key press anywhere on the page. Returns a clean-up for useEffect. */
export function preloadOnFirstTouch(load: Load): () => void {
  const go = () => {
    stop();
    run(load);
  };
  const stop = () => {
    window.removeEventListener("pointerdown", go, OPTS);
    window.removeEventListener("keydown", go, OPTS);
  };
  window.addEventListener("pointerdown", go, OPTS);
  window.addEventListener("keydown", go, OPTS);
  return stop;
}

/**
 * Put the returned ref on the button that opens the sheet: pointer-down or focus on it, or the button coming into view
 * once the person has started scrolling (not while the page is still settling), starts the download.
 * `onReady` runs once the code has arrived: use it to mount the sheet closed (it draws nothing), so the first tap only
 * opens it. Without that, React holds a lazily loaded part back for up to 300 ms on its first appearance.
 */
export function usePreloadOnIntent<T extends HTMLElement>(load: Load, onReady?: () => void) {
  const ref = useRef<T>(null);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let io: IntersectionObserver | undefined;
    const go = () => {
      stop();
      load().then(
        () => ready.current?.(),
        () => {},
      );
    };
    const watch = () => {
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) go();
      });
      io.observe(el);
    };
    const stop = () => {
      el.removeEventListener("pointerdown", go, OPTS);
      el.removeEventListener("focus", go);
      window.removeEventListener("scroll", watch, OPTS);
      io?.disconnect();
    };
    el.addEventListener("pointerdown", go, OPTS);
    el.addEventListener("focus", go);
    window.addEventListener("scroll", watch, { ...OPTS, once: true });
    return stop;
  }, [load]);
  return ref;
}
