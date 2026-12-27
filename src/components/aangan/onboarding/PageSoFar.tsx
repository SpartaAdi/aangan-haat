import type { CategoryKey } from "@/design/tokens";
import { cn } from "@/lib/utils";
import { Dotted } from "../Dotted";
import { CategoryIcon, categoryClasses } from "../CategoryIcon";

/**
 * "Your page so far": grows on top from screen 2 on. Its height is kept from the start (one line for the name, one for
 * the facts), so nothing below it moves while someone types. A page still called "Mehendi" doesn't say it twice.
 */
export function PageSoFar({ category, over, name, empty, facts }: { category: CategoryKey; over: string; name: string; empty: string; facts: string[] }) {
  const c = categoryClasses[category];
  return (
    <section className="flex items-start gap-3 rounded-card bg-surface p-3 shadow-card" data-testid="page-so-far">
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-chip", c.tint, c.ink)}>
        <CategoryIcon category={category} className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-small leading-tight text-ink-3">{over}</p>
        <p className={cn("mt-0.5 line-clamp-2 break-words font-display text-h2 leading-snug", name ? "text-ink" : "text-ink-3")}>{name || empty}</p>
        <p className="min-h-[1.5em] break-words text-small text-ink-2"><Dotted text={facts.filter((f) => f !== name).join(" · ")} /></p>
      </div>
    </section>
  );
}
