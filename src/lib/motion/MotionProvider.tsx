"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * Wrap only the screens that use `m.*` components (spring ticks, exit animations).
 * Simple state changes (press, chip check, progress fill) use CSS transitions and need no provider,
 * which keeps Motion (~11 KB) out of routes that don't animate. Today only the gallery (/dev/ui) uses it. A screen
 * that does should load `domAnimation` on its own `import()` again; that costs every page one line in its list of files.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    // reducedMotion="user": when the phone asks for less motion, transforms are skipped and only fades remain.
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
