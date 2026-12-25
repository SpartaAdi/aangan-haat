/**
 * Motion presets — DESIGN.md §2 "Motion" and aangan-ui §6.
 * Rules: transform/opacity only · enter = ease-out · exit = ease-out too, only shorter ·
 * on-screen movement = ease-in-out · nothing over 400ms · reduced motion = fade only.
 *
 * Simple state changes use CSS (globals.css): press (.pressable), chip check (.chip-check),
 * progress fill (.progress-fill), sheet timing (Vaul overrides). Motion (`m.*`) is for springs
 * and exit animations, inside <MotionProvider>.
 */

type Bezier = [number, number, number, number];

export const ease = {
  out: [0.23, 1, 0.32, 1] as Bezier,
  drawer: [0.32, 0.72, 0, 1] as Bezier,
  inOut: [0.77, 0, 0.175, 1] as Bezier,
};

/** Milliseconds. Keep every value ≤ 400 (unit-tested). */
export const duration = {
  press: 120,
  chip: 160,
  page: 220,
  sheetIn: 300,
  sheetOut: 220,
  toast: 200,
} as const;

const s = (ms: number) => ms / 1000;

export const transitions = {
  press: { duration: s(duration.press), ease: ease.out },
  chip: { duration: s(duration.chip), ease: ease.out },
  pageEnter: { duration: s(duration.page), ease: ease.out },
  pageExit: { duration: s(duration.page * 0.7), ease: ease.out },
  sheetIn: { duration: s(duration.sheetIn), ease: ease.drawer },
  sheetOut: { duration: s(duration.sheetOut), ease: ease.drawer },
  /** Success tick: confident, no wobble. */
  tick: { type: "spring" as const, stiffness: 500, damping: 30 },
};

/** Page change: fade + 8px rise. */
export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  enter: { opacity: 1, y: 0, transition: transitions.pageEnter },
  exit: { opacity: 0, y: -4, transition: transitions.pageExit },
};

/** Success tick (attendance marked, marked paid). */
export const tickVariants = {
  hidden: { opacity: 0, scale: 0.8, transition: { duration: s(duration.chip * 0.6), ease: ease.out } },
  shown: { opacity: 1, scale: 1, transition: transitions.tick },
};
