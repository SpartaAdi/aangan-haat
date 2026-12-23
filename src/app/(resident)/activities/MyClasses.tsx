"use client";

import { ChevronRight, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { TodayAbsent, type TodayInfo } from "./TodayAbsent";

export type MyClass = { id: string; batch: string; when: string; by: string; child: string; left: string | null; /** S10b */ extra?: string | null; /** S10e: a class today, not cancelled → "Absent today" on the card. */ today?: TodayInfo | null };

function ClassLines({ c }: { c: MyClass }) {
  return (
    <>
      {/* The child leads: two children in one class gave two cards with the same title (S7b audit). */}
      <span className="mb-0.5 block break-words text-small font-semibold text-brand">{c.child}</span>
      <span className="block break-words text-body-strong text-ink">{c.batch}</span>
      <span className="mt-0.5 block break-words text-small text-ink-2">{c.by}</span>
      <span className="mt-1 flex items-start gap-1.5 break-words text-small text-ink-2">
        <Clock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
        {c.when}
      </span>
      {c.extra && (
        <span className="mt-1 inline-block break-words rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="my-class-extra">
          {c.extra}
        </span>
      )}
    </>
  );
}

export function MyClasses({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("myClasses");
  return (
    <section className="space-y-3">
      {/* S13f: the page itself has the h1 now, also when there are no classes. */}
      <h2 className="font-display text-h1 text-ink">{t("title")}</h2>
      <ul className="space-y-3" data-testid="my-classes">
        {classes.map((c) => (
          <li key={c.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-class">
            {/* S6b: a current class opens its class screen (notices to the host, own child's attendance). Its name is the
                visible text (child, class, host, time): S7b, label-in-name. */}
            {c.left ? (
              <ClassLines c={c} />
            ) : (
              <Link href={`/activities/${c.id}`} prefetch={false} className="pressable -m-1 flex items-center gap-2 rounded-chip p-1" data-testid="open-class">
                <span className="min-w-0 flex-1">
                  <ClassLines c={c} />
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
            {/* S9c C-1: "Remove us from this class" moved to the bottom of the class page, behind a confirm. */}
            {c.left && <p className="mt-2 text-small font-semibold text-ink-3">{c.left}</p>}
            {/* S10e Part A: outside the link (no button inside a link). */}
            {!c.left && c.today && <TodayAbsent enrollment={c.id} info={c.today} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
