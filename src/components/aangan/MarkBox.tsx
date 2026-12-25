import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * MarkBox — the small box in front of a button that marks something ("☐ Collected"). Empty = not done yet, a tick =
 * done. Without it a button that says "Collected" reads as if it had already happened (PLAN.md part 9).
 */
export function MarkBox({ on = false }: { on?: boolean }) {
  return (
    <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-[6px] border-2", on ? "border-success bg-success text-white" : "border-field bg-surface")}>
      {on && <Check className="size-3.5" strokeWidth={3.5} />}
    </span>
  );
}
