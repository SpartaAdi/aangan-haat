import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** R2a · one line of a list that opens another screen: small icon, name, what is there now. Stands in <ul className="lines">. */
export function ListRow({ href, icon, title, note, soft = false, whole = false, className, ...rest }: { href: string; icon: ReactNode; title: ReactNode; note?: ReactNode; /** Nothing saved yet: shown lighter. */ soft?: boolean; /** Never cut with "…": it holds a time or a number. */ whole?: boolean } & Omit<ComponentProps<typeof Link>, "href" | "title">) {
  return (
    <li>
      <Link href={href} prefetch={false} className={cn("pressable flex min-h-15 items-center gap-3 py-2.5 [&>svg:first-child]:size-5.5 [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-brand", className)} {...rest}>
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body-strong text-ink">{title}</span>
          {note && <span className={cn("break-words text-small", whole ? "block" : "line-clamp-2", soft ? "text-ink-3" : "text-ink-2")}>{note}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </Link>
    </li>
  );
}
