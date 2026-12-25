import { useLayoutEffect, useRef } from "react";

/**
 * Letters typed on a slow phone before this screen's code has started stand in the boxes, but React doesn't know them:
 * its next change would wipe them, and Save would send nothing. This hands them over once, before the first paint.
 * Put the returned ref around the boxes and give each box a `name`. `typed(name)` is what stands in it, or null.
 */
export function useEarlyWords<T extends HTMLElement>(take: (typed: (name: string) => string | null) => void) {
  const around = useRef<T>(null);
  useLayoutEffect(() => {
    take((name) => around.current?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? null);
    // Once: from here on React hears every letter itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return around;
}
