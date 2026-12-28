import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** R4b · beside a tool that was turned on and not opened yet. Two words at most, never a colour alone. */
export function NewTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-pill bg-brand-tint px-2 py-0.5 text-small leading-5 font-semibold text-lead-ink no-underline", className)} data-testid="tool-new">
      {children}
    </span>
  );
}
