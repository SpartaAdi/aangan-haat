"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Admin links (S7b): one row that scrolls sideways on a phone instead of wrapping into 3–4 rows,
 * with the current page marked (brand tint + aria-current). Every link is ≥ 44 px tall.
 */
export function AdminNav({ label, links }: { label: string; links: Array<{ href: string; text: string }> }) {
  const path = usePathname();
  const current = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));
  return (
    <nav aria-label={label} className="-mx-4 -my-1.5 overflow-x-auto px-4 py-1.5 sm:mx-0 sm:overflow-visible sm:px-0">
      <ul className="flex w-max gap-1 text-body font-semibold sm:w-auto sm:flex-wrap">
        {links.map((l) => {
          const on = current(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={cn("pressable inline-flex min-h-11 items-center whitespace-nowrap rounded-chip px-3", on ? "bg-brand-tint text-brand" : "text-ink-2")}
              >
                {l.text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
