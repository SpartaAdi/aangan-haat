import { getTranslations } from "next-intl/server";
import Link from "next/link";

export type DayClass = { href: string; label: string };

/** S13c: the same batch's other classes that day, as plain links above the list (server-rendered: no client code). */
export async function DayClasses({ items }: { items: DayClass[] }) {
  if (!items.length) return null;
  const t = await getTranslations("slot");
  return (
    <nav aria-label={t("sameDay")} className="mx-auto flex max-w-lg flex-wrap items-center gap-2 px-4 pt-2" data-testid="att-day-classes">
      <span className="text-small text-ink-3">{t("sameDay")}</span>
      {items.map((i) => (
        <Link key={i.href} href={i.href} prefetch={false} className="pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] border-brand/30 bg-surface px-3 text-small font-semibold text-brand" data-testid="att-day-class">
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
