import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * S10d · the one "See more" pattern (DESIGN.md › Lean copy): one short line shows, the rest opens under it.
 * A native <details>: no JavaScript, works before the page's script loads, keyboard + screen reader for free.
 * `label` closed, `less` (optional) open; the chevron turns. Use it on every screen that has detail to fold.
 */
export function SeeMore({
  label,
  less,
  children,
  className,
  testId = "see-more",
  open = false,
}: {
  label: string;
  less?: string;
  children: ReactNode;
  className?: string;
  testId?: string;
  open?: boolean;
}) {
  return (
    <details className={cn("group", className)} data-testid={testId} open={open}>
      <summary className="pressable inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-body font-semibold text-brand [&::-webkit-details-marker]:hidden">
        <span className={less ? "group-open:hidden" : undefined}>{label}</span>
        {less && <span className="hidden group-open:inline">{less}</span>}
        <ChevronDown className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
