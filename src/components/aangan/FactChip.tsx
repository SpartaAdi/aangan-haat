import type { ReactNode } from "react";
import { assertFactualBadge } from "@/lib/rules/badges";
import { cn } from "@/lib/utils";

/**
 * FactChip — neutral grey, factual text only (CLAUDE.md rule 8).
 * Throws in dev/test if the text uses "verified", "safe", "trusted", "Top Rated"… so it can't ship.
 */
export function FactChip({ text, icon, className }: { text: string; icon?: ReactNode; className?: string }) {
  assertFactualBadge(text);
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-start gap-1.5 rounded-chip bg-chip-neutral px-2.5 py-1 text-small text-ink-2 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
    >
      {icon}
      <span className="min-w-0 break-words">{text}</span>
    </span>
  );
}
