"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

// Animation features load in a separate chunk after first paint (keeps route JS small).
const loadFeatures = () => import("./features").then((m) => m.default);

/**
 * Wrap only the screens that use `m.*` components (spring ticks, exit animations).
 * Simple state changes (press, chip check, progress fill) use CSS transitions and need no provider,
 * which keeps Motion (~11 KB) out of routes that don't animate.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    // reducedMotion="user": when the phone asks for less motion, transforms are skipped and only fades remain.
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
