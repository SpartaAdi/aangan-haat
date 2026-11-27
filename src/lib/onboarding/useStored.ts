"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Reads a localStorage key as React state without effects (useSyncExternalStore).
 * Writes made through `writeStored` (or other tabs) re-render every reader.
 * Server render / no storage → null, so pages render the same on the server and first paint.
 */
const EVENT = "aangan-storage";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Memory fallback when storage throws (private mode): answers still work for this visit. */
const memory = new Map<string, string>();

export function writeStored(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    /* memory only */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useStored<T>(key: string, parse: (value: unknown) => T): T | undefined {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key) ?? memory.get(key) ?? "",
    () => undefined,
  );
  return useMemo(() => {
    if (raw === undefined) return undefined; // server / before hydration
    try {
      return parse(raw ? (JSON.parse(raw) as unknown) : null);
    } catch {
      return parse(null);
    }
  }, [raw, parse]);
}
