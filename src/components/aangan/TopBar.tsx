import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LangToggle } from "./LangToggle";

/**
 * TopBar — back (optional), title, LangToggle. Neutral chrome, no logo (DESIGN.md §4).
 * The title wraps instead of truncating: overflow clipping cuts Devanagari matras.
 */
export function TopBar({ title, start, action, className }: { title?: string; start?: ReactNode; /** e.g. "Sign in" for guests, just before EN/हिं */ action?: ReactNode; className?: string }) {
  return (
    <header className={cn("pt-safe sticky top-0 z-20 bg-bg/90 backdrop-blur-sm", className)}>
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-2 px-4">
        {start}
        {title && <p className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{title}</p>}
        <div className="ml-auto flex items-center gap-2">
          {action}
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
