import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LangToggle } from "./LangToggle";

/**
 * TopBar — back (optional), title, one small button for language and text size. Page colour, no logo (DESIGN.md §4).
 * On a tab the title is the big one; behind a back arrow it is one step smaller. It wraps instead of being cut:
 * clipping would cut Devanagari matras. `main` = this title is the screen's main heading (screens with no h1 below).
 */
export function TopBar({ title, start, action, main = false, className }: { title?: ReactNode; start?: ReactNode; /** e.g. "Sign in" for guests, just before the small button */ action?: ReactNode; main?: boolean; className?: string }) {
  const Title = main ? "h1" : "p";
  return (
    <header className={cn("pt-safe top-line sticky top-0 z-20 bg-bg", className)}>
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-1.5 pr-2 pl-4">
        {start}
        {title && <Title className={cn("min-w-0 flex-1 break-words pt-0.5 font-display text-ink", start ? "text-h2" : "text-h1")}>{title}</Title>}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {action}
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
