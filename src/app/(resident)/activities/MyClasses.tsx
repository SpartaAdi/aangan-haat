import { ChevronRight, Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export type MyClass = {
  id: string;
  batch: string;
  when: string;
  by: string;
  child: string;
  left: string | null;
  /** S10b: "Extra class · Sat 14 Dec, 5–6 PM" */
  extra: string | null;
  /** R3b: "Next: Today, 5 PM" */
  next: string | null;
  /** R3b: "Came to 8 of 9 marked classes · 1 not marked yet" (this month, the host's own marks). */
  came: string | null;
};

function ClassLines({ c }: { c: MyClass }) {
  return (
    <span className="block min-w-0 flex-1 break-words">
      {/* The child leads: two children in one class gave two cards with the same title (S7b audit). */}
      <span className="block text-small font-semibold text-brand">{c.child}</span>
      <span className="block text-body-strong text-ink">{c.batch}</span>
      <span className="block text-small text-ink-2">{c.by}</span>
      <span className="mt-0.5 flex items-start gap-1.5 text-small text-ink-2">
        <Clock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
        <span className="min-w-0">{c.when}</span>
      </span>
      {c.next && <span className="mt-1 block text-small font-semibold text-ink" data-testid="my-class-next">{c.next}</span>}
      {c.came && <span className="block text-small text-ink-2" data-testid="my-class-came">{c.came}</span>}
      {c.extra && (
        <span className="mt-1.5 inline-block rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="my-class-extra">
          {c.extra}
        </span>
      )}
      {/* S9c C-1: "Remove us from this class" is at the bottom of the class page, behind a confirm. */}
      {c.left && <span className="mt-1 block text-small font-semibold text-ink-2">{c.left}</span>}
    </span>
  );
}

/** My classes › Classes. A current class opens its own screen; its name is the visible text (S7b, label-in-name). No browser code. */
export async function MyClasses({ classes }: { classes: MyClass[] }) {
  const t = await getTranslations("activities");
  return (
    <section className="space-y-2" aria-labelledby="classes-h">
      <h2 id="classes-h" className="font-display text-h2 text-ink">{t("classes")}</h2>
      <ul className="divide-y divide-line rounded-card bg-surface shadow-card" data-testid="my-classes">
        {classes.map((c) => (
          <li key={c.id} data-testid="my-class">
            {c.left ? (
              <div className="p-4">
                <ClassLines c={c} />
              </div>
            ) : (
              <Link href={`/activities/${c.id}`} prefetch={false} className="pressable flex items-center gap-2 p-4" data-testid="open-class">
                <ClassLines c={c} />
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
