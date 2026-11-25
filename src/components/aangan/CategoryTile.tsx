import type { ComponentProps } from "react";
import type { CategoryKey } from "@/design/tokens";
import { cn } from "@/lib/utils";
import { CategoryIcon, categoryClasses } from "./CategoryIcon";

type CategoryTileProps = ComponentProps<"button"> & { category: CategoryKey; label: string };

/** CategoryTile — unified icon on a soft tint (aangan-ui §2). No stock photos. */
export function CategoryTile({ category, label, className, ...props }: CategoryTileProps) {
  const c = categoryClasses[category];
  return (
    <button
      type="button"
      className={cn(
        "pressable flex min-h-[104px] w-full flex-col items-start justify-between gap-3 rounded-card p-3.5 text-left",
        c.tint,
        className,
      )}
      {...props}
    >
      <span className={cn("grid size-11 place-items-center rounded-chip bg-white/70", c.ink)}>
        <CategoryIcon category={category} className="size-6" strokeWidth={2} />
      </span>
      <span className={cn("text-body font-semibold leading-snug break-words", c.ink)}>{label}</span>
    </button>
  );
}
