import type { CSSProperties, ReactNode } from "react";
import "./sign.css";
import { EMBLEMS, emblemFor, type EmblemKey } from "@/lib/sign/art";
import { FRAMES, RULES, signFit, signMonogram, signVariant } from "@/lib/sign/look";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";

/** One of the sign's drawings: brush lines in the marigold, never a person. */
export function Emblem({ k, className }: { k: EmblemKey; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("sign-emblem", className)} aria-hidden focusable="false">
      {EMBLEMS[k].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export type SignProps = {
  type: BusinessType;
  category: string | null | undefined;
  /** The page's id picks the frame and the rule, so two pages of one kind differ. It is known from the first screen of the set-up and never changes. Without it, the plain board. */
  seed?: string | null;
  /** "Dance", "Tiffin": the kind of work, in the reader's language. */
  kind: ReactNode;
  name: string;
  /** "by Priya · Tower A3", already put together. Never a flat (CLAUDE.md rule 10). */
  by?: ReactNode;
  /** `page` is the board on top of a page; `small` the same board in a tighter place. */
  size?: "page" | "small";
  /** The name is the page's heading. */
  heading?: boolean;
  /** Hangs in once (F2 motion). Only where the page was opened from outside. */
  hang?: boolean;
  /** Wraps the name, e.g. to let it travel from a card. */
  wrapName?: (name: ReactNode) => ReactNode;
  className?: string;
  testId?: string;
};

/**
 * F2 · the painted sign, one part for the page, My page, the set-up and the poster. Painted only from what the host
 * typed: kind, name, first name, tower or clubhouse. It is a board, not a button: nothing on it can be pressed.
 * No hooks and no language import, so a server screen ships no code for it.
 */
export function Sign({ type, category, seed, kind, name, by, size = "page", heading, hang, wrapName, className, testId = "sign" }: SignProps) {
  const fit = signFit(name || " ");
  const v = signVariant(seed);
  const Name = heading ? "h1" : "p";
  const title = (
    <Name className="sign-name" data-testid={`${testId}-name`}>
      {name}
    </Name>
  );
  return (
    <div
      className={cn("sign", `sign--${type}`, `sign--${FRAMES[v.frame]}`, size === "small" && "sign--small", hang && "sign--hang", className)}
      style={{ "--sign-w": fit.w, "--sign-max": fit.max } as CSSProperties}
      data-testid={testId}
      data-frame={FRAMES[v.frame]}
      data-rule={v.rule}
    >
      <p className="sign-kind">{kind}</p>
      {wrapName ? wrapName(title) : title}
      <div className="sign-foot">
        <div className="sign-who">
          <svg viewBox="0 0 64 8" className="sign-rule" aria-hidden focusable="false">
            <path d={RULES[v.rule]} />
          </svg>
          {by ? <p className="sign-by">{by}</p> : null}
        </div>
        <Emblem k={emblemFor(type, category)} />
      </div>
    </div>
  );
}

/**
 * The sign as a small square (for Home's rows, run 2 of DECISIONS.md): colour, frame, drawing and up to two letters of the name, so two
 * pages of one kind can be told apart at a glance. Decoration only: the name stands beside it as text.
 */
export function SignSquare({ type, category, seed, name, className, testId = "sign-square" }: Pick<SignProps, "type" | "category" | "seed" | "name" | "className" | "testId">) {
  const v = signVariant(seed);
  return (
    <div className={cn("sign sign--square", `sign--${type}`, `sign--${FRAMES[v.frame]}`, className)} aria-hidden data-testid={testId} data-frame={FRAMES[v.frame]}>
      <Emblem k={emblemFor(type, category)} />
      <span className="sign-mono">{signMonogram(name)}</span>
    </div>
  );
}

/**
 * A page that is paused or not there keeps a board, turned quiet: no colour of a kind, no drawing, only the plain words.
 * `title` is the screen's heading.
 */
export function SignQuiet({ kind, title, testId = "sign-quiet" }: { kind?: ReactNode; title: string; testId?: string }) {
  const fit = signFit(title);
  return (
    <div className="sign sign--quiet" style={{ "--sign-w": fit.w, "--sign-max": Math.min(fit.max, 1.45) } as CSSProperties} data-testid={testId}>
      {kind ? <p className="sign-kind">{kind}</p> : null}
      <h1 className="sign-name">{title}</h1>
    </div>
  );
}
