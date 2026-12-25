"use client";

import { useEffect, useState, type ComponentType } from "react";

/**
 * A part that opens on a tap: loaded on that tap, and on the screen the moment it is here. next/dynamic puts an empty
 * placeholder first, and React then waits 0.3 s on purpose before it swaps the two; on a slow phone that was most of
 * the wait. `warm` can start the download when the finger comes down. A file that can't be fetched ends on the
 * "This screen didn't open" screen, as with next/dynamic.
 */
export function onTap<P extends object>(load: () => Promise<ComponentType<P>>) {
  let part: ComponentType<P> | null = null;
  const get = () => load().then((c) => void (part = c));
  function OnTap(props: P) {
    const [, show] = useState(part !== null);
    useEffect(() => {
      if (part) return;
      let here = true;
      get().then(
        () => here && show(true),
        (e: unknown) =>
          here &&
          show(() => {
            throw e;
          }),
      );
      return () => {
        here = false;
      };
    }, []);
    const Part = part;
    return Part ? <Part {...props} /> : null;
  }
  OnTap.warm = () => void get().catch(() => undefined);
  return OnTap;
}
