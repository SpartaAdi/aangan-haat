import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** R4b · beside a tool that was turned on and not opened yet. Two words at most, never a colour alone. */
export function NewTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("shrink-0", className)} data-testid="tool-new">
      {/* Its own inline block, so the line under a link never runs through it. */}
      <span className="inline-block rounded-pill bg-brand-tint px-2 py-0.5 text-small leading-5 font-semibold text-lead-ink">{children}</span>
    </span>
  );
}
