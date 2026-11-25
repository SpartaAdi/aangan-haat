import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StickyCTAProps = {
  /** Value > label: "₹1,500" big, "per month" small. Omit for free actions. */
  price?: { value: string; unit?: string };
  /** The one specific action, e.g. <Button>Book free trial · Thu 4:30 PM</Button>. */
  action: ReactNode;
  /** One factual reassurance line under the CTA ("Free trial · no payment now"). */
  reassurance?: string;
  /** Fixed to the bottom of the screen (default). The gallery renders it in place. */
  floating?: boolean;
  className?: string;
};

/** StickyCTA — price + one specific action + reassurance, in the thumb zone, clear of the home bar. */
export function StickyCTA({ price, action, reassurance, floating = true, className }: StickyCTAProps) {
  return (
    <div
      className={cn(
        "pb-safe border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm",
        floating && "fixed inset-x-0 bottom-0 z-30",
        !floating && "rounded-card shadow-card",
        className,
      )}
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        {price && (
          <div className="shrink-0">
            <p className="font-display text-h2 leading-none text-ink tabular-nums">{price.value}</p>
            {price.unit && <p className="mt-1 text-small text-ink-3">{price.unit}</p>}
          </div>
        )}
        <div className="min-w-0 flex-1 [&_[data-slot=button]]:h-auto">{action}</div>
      </div>
      {reassurance && <p className="mx-auto mt-2 max-w-lg text-center text-small text-ink-3">{reassurance}</p>}
    </div>
  );
}
