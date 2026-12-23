import type { ReactNode } from "react";
import { TIMES, type RwaMonth } from "@/lib/admin/rwa";
import { adminST as ts } from "@/lib/admin/t";
import { adminDay, card } from "@/lib/admin/ui";

const count = (n: number) => new Intl.NumberFormat("en-IN").format(n);

/** The page that is printed: totals only, nothing that points to a host, a page, a tower or a family. */
export function RwaSheet({ report: r }: { report: RwaMonth }) {
  const day = adminDay(`${r.day}T12:00:00+05:30`);
  const month = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${r.month}-15T12:00:00+05:30`));
  return (
    <article className={`${card} space-y-6 p-4 sm:p-6 print:p-0 print:shadow-none`} data-testid="rwa-sheet">
      <header>
        <h1 className="font-display text-h1 text-ink">{ts("rwa.title", { month })}</h1>
        <p className="text-body text-ink-2">{ts("rwa.sub")}</p>
      </header>
      {!r.enough ? (
        <p className="text-body text-ink" data-testid="rwa-none">{ts("rwa.none")}</p>
      ) : (
        <>
          <Part title={ts("rwa.pages", { day })} hint={r.other === null ? undefined : ts("rwa.together")} id="pages">
            {r.types.map((x) => (
              <Line key={x.type} name={ts(`ideas.types.${x.type}`)} value={count(x.pages)} />
            ))}
            {r.other !== null && <Line name={ts(r.types.length === 0 ? "rwa.all" : "rwa.other")} value={count(r.other)} />}
          </Part>
          <Part title={ts("rwa.times")} hint={ts("rwa.timesHint")} id="times">
            {TIMES.map((k) => {
              const n = r.times[k];
              return <Line key={k} name={ts(`rwa.time.${k}`)} value={n === null ? null : count(n)} />;
            })}
          </Part>
          <Part title={ts("rwa.heldTitle")} hint={ts("rwa.heldHint", { day })} id="held">
            <Line name={ts("rwa.held", { month })} value={r.held === null ? null : count(r.held)} />
          </Part>
        </>
      )}
      <p className="border-t border-line pt-4 text-small text-ink-2" data-testid="rwa-footer">{ts("rwa.footer", { day })}</p>
    </article>
  );
}

function Part({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid" data-testid={`rwa-${id}`}>
      <h2 className="font-display text-h2 text-ink">{title}</h2>
      {hint && <p className="text-small text-ink-2">{hint}</p>}
      <dl className="mt-1 divide-y divide-line">{children}</dl>
    </section>
  );
}

function Line({ name, value }: { name: string; value: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-body text-ink">{name}</dt>
      <dd className={value === null ? "text-right text-body text-ink-2" : "text-right text-h2 font-semibold text-ink tabular-nums"}>{value ?? ts("rwa.few")}</dd>
    </div>
  );
}
