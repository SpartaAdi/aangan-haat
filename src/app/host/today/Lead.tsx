import type { ComponentProps, ReactNode } from "react";
import { PageLink } from "@/components/aangan/PageLink";
import { cn } from "@/lib/utils";

/**
 * R2a · The one violet card on top of Today: the thing to do now, with its one white button. A plain card with links in
 * it, no script.
 */
export function Lead({ over, side, title, children, ...rest }: { over?: string; side?: ReactNode; title: ReactNode; children?: ReactNode } & Omit<ComponentProps<"section">, "title">) {
  return (
    <section className="space-y-1.5 rounded-sheet bg-lead p-4 text-white shadow-lead" {...rest}>
      {(over || side) && (
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-small font-bold text-lead-sub">
          <span className="min-w-0 break-words">{over}</span>
          {side}
        </p>
      )}
      {title}
      {children}
    </section>
  );
}

/** Headings are ink by default, so this one says white itself. A long name steps down one size. */
export const LeadTitle = ({ children, small = false }: { children: ReactNode; small?: boolean }) => (
  <h2 className={`line-clamp-3 min-w-0 break-words font-display leading-tight text-white ${small ? "text-h1" : "text-display"}`}>{children}</h2>
);
export const LeadNote = ({ children, ...rest }: { children: ReactNode } & ComponentProps<"p">) => (
  <p className="break-words text-body text-lead-sub" {...rest}>
    {children}
  </p>
);

/** The white button is the first big action; a second one on the same card has only an edge. */
export function LeadButton({ href, icon, quiet = false, children, ...rest }: { href: string; icon?: ReactNode; quiet?: boolean; children: ReactNode } & Omit<ComponentProps<typeof PageLink>, "href">) {
  return (
    <PageLink
      href={href}
      className={cn(
        "pressable flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card px-4 py-3 text-center text-body font-bold leading-tight [&_svg]:size-5 [&_svg]:shrink-0",
        quiet ? "border-[1.5px] border-white/40 text-white" : "bg-surface text-lead-ink",
      )}
      {...rest}
    >
      {icon}
      <span className="min-w-0 break-words">{children}</span>
    </PageLink>
  );
}
