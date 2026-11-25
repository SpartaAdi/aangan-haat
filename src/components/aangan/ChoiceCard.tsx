import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type ChoiceCardProps = ComponentProps<"button"> & {
  /** Render as a non-interactive span (when the card sits inside a link). */
  asSpan?: boolean;
  icon: ReactNode;
  title: string;
  example: string;
  selected?: boolean;
  /** Tailwind classes for the icon tile, e.g. a category tint + ink. */
  iconClassName?: string;
};

/** ChoiceCard — icon tile + title + one-line example, for onboarding choices (DESIGN.md §3). */
export function ChoiceCard({ icon, title, example, selected = false, iconClassName, className, asSpan = false, ...props }: ChoiceCardProps) {
  const Comp = asSpan ? "span" : "button";
  return (
    <Comp
      {...(asSpan ? {} : { type: "button" as const, "aria-pressed": selected })}
      className={cn(
        // Inside a link the link itself is .pressable; scaling both would shrink to 0.94.
        !asSpan && "pressable",
        "flex w-full items-center gap-3.5 rounded-card border-[1.5px] bg-surface p-4 text-left shadow-card",
        selected ? "border-brand bg-brand-tint" : "border-transparent",
        className,
      )}
      {...(asSpan ? {} : props)}
    >
      <span
        aria-hidden
        className={cn("grid size-12 shrink-0 place-items-center rounded-chip bg-brand-tint text-brand [&_svg]:size-6", iconClassName)}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink break-words">{title}</span>
        <span className="mt-0.5 block text-small text-ink-3 break-words">{example}</span>
      </span>
    </Comp>
  );
}
