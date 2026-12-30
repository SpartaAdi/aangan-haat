import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { MarkBox } from "@/components/aangan/MarkBox";
import { cn } from "@/lib/utils";

/** The small button of a row that marks something ("☐ Collected"): an empty box until it is done, a tick after. */
export function MarkButton({ on, label, testId }: { on: boolean; label: string; testId: string }) {
  return (
    <button
      type="submit"
      aria-pressed={on}
      className={cn("pressable inline-flex min-h-11 items-center gap-2 rounded-card px-3 text-small font-bold", on ? "bg-success-tint text-success-ink" : "bg-brand-tint text-lead-ink")}
      data-testid={testId}
    >
      <MarkBox on={on} />
      {label}
    </button>
  );
}

/**
 * R2a · One order or job on a line: who, what, when and how much, whether it is paid, and its one button beside it. A tap
 * on the line opens the rest (how they paid, Delete). Plain `<details>`: works before any script, costs no script.
 */
export function RecordRow({
  testId,
  status,
  who,
  where,
  what,
  when,
  total,
  paid,
  openLabel,
  mark,
  children,
}: {
  testId: string;
  status: string;
  who: string;
  where: string;
  what: string;
  when: string | null;
  total: string;
  paid: { yes: boolean; label: string };
  openLabel: string;
  mark: ReactNode;
  children?: ReactNode;
}) {
  const facts = (
    <>
      <span className="block break-words text-body-strong text-ink">
        {who} <span className="text-small font-normal whitespace-nowrap text-ink-3">{where}</span>
      </span>
      <span className="block break-words text-body text-ink-2">{what}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-2">
        <span>
          {when ? `${when} · ` : ""}
          <b className="text-ink tabular-nums">{total}</b>
        </span>
        <span className={cn("inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-micro font-bold", paid.yes ? "bg-success-tint text-success-ink" : "bg-wait text-warn-ink")}>
          {paid.yes && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
          {paid.label}
        </span>
      </span>
    </>
  );
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-3" data-testid={testId} data-status={status} data-paid={paid.yes ? "1" : "0"}>
      {children ? (
        <details className="group/row peer/row min-w-0">
          <summary className="pressable flex min-h-11 cursor-pointer list-none items-start gap-2 text-left [&::-webkit-details-marker]:hidden" data-testid={`${testId}-open`}>
            <span className="min-w-0 flex-1">{facts}</span>
            <span className="sr-only">{openLabel}</span>
            <ChevronDown className="mt-1 size-5 shrink-0 text-ink-3 transition-transform duration-150 ease-out group-open/row:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
        </details>
      ) : (
        <div className="min-w-0">{facts}</div>
      )}
      <div>{mark}</div>
      {children && <div className="col-span-2 hidden space-y-1 pt-3 peer-open/row:block">{children}</div>}
    </li>
  );
}

/** UPI · Cash · Other as one row of buttons, or what was marked with a way to take it back. The caller gives the form action. */
export function PaidButtons({
  action,
  id,
  name,
  method,
  words,
  testId,
}: {
  action: (form: FormData) => Promise<void>;
  id: string;
  name: "order" | "job";
  method: string | null;
  words: { how: string; undo: string; paid: string; methods: Record<"upi" | "cash" | "other", string> };
  testId: string;
}) {
  if (method)
    return (
      <form action={action} className="flex flex-wrap items-center gap-x-3">
        <input type="hidden" name={name} value={id} />
        <input type="hidden" name="method" value="" />
        <span className="text-body font-semibold text-success-ink">{words.paid}</span>
        <button type="submit" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid={`${testId}-unpaid`}>
          {words.undo}
        </button>
      </form>
    );
  return (
    <div className="space-y-2">
      <p className="text-small font-semibold text-ink-2">{words.how}</p>
      <div className="flex flex-wrap gap-2">
        {(["upi", "cash", "other"] as const).map((m) => (
          <form key={m} action={action} className="flex-auto">
            <input type="hidden" name={name} value={id} />
            <input type="hidden" name="method" value={m} />
            <button type="submit" className="pressable inline-flex min-h-12 w-full items-center justify-center rounded-card bg-brand-tint px-4 text-body font-bold text-lead-ink" data-testid={`${testId}-paid-${m}`}>
              {words.methods[m]}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}

/** Delete asks first (PLAN.md: a question only where a message has gone out, or for delete): the record and what was paid go for good. */
export function DeleteAsk({ action, id, name, testId, words }: { action: (form: FormData) => Promise<void>; id: string; name: "order" | "job"; testId: string; words: { ask: string; sure: string; yes: string } }) {
  return (
    <details className="open:basis-full">
      <summary className="pressable inline-flex min-h-11 cursor-pointer list-none items-center text-small font-semibold text-danger underline underline-offset-4 [&::-webkit-details-marker]:hidden" data-testid={`${testId}-delete-ask`}>
        {words.ask}
      </summary>
      <form action={action} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-chip border-[1.5px] border-line p-3">
        <input type="hidden" name={name} value={id} />
        <p className="text-body text-ink">{words.sure}</p>
        <button type="submit" className="pressable min-h-11 rounded-card border-[1.5px] border-danger bg-surface px-4 text-body font-semibold text-danger" data-testid={`${testId}-delete`}>
          {words.yes}
        </button>
      </form>
    </details>
  );
}

/** What to make as short pieces in one line: "3 × Dal · 1 × Cake", the number first and strong. */
export function MakeLine({ items, className }: { items: { name: string; qty: number }[]; className?: string }) {
  return (
    <p className={cn("break-words text-small text-ink-2", className)}>
      {items.map((x, i) => (
        <span key={x.name}>
          <b className="text-ink tabular-nums">{x.qty}</b> × {x.name}
          {i < items.length - 1 && "\u00a0· "}
        </span>
      ))}
    </p>
  );
}
