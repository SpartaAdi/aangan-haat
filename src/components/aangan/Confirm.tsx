/**
 * One tap + one confirm with no browser code (S12a): a <details> whose summary looks like a quiet link; opening it
 * shows the question, what happens, and two buttons. "Yes" posts the server action; "No" reloads the screen (closed).
 * Never confirm-shaming: both answers are plain, the safe one is the filled button.
 */
export function Confirm({
  label,
  question,
  body,
  yes,
  no,
  action,
  hidden,
  testId,
}: {
  label: string;
  question: string;
  body?: string;
  yes: string;
  no: string;
  action: (form: FormData) => Promise<void>;
  hidden?: Record<string, string>;
  testId: string;
}) {
  return (
    <details className="group" data-testid={testId}>
      <summary className="pressable inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center text-body font-semibold text-danger underline underline-offset-4 group-open:hidden [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <div className="mt-1 rounded-card border-[1.5px] border-line bg-surface p-4 shadow-card" role="group" aria-label={question}>
        <p className="break-words text-body font-semibold text-ink">{question}</p>
        {body && <p className="mt-1 break-words text-body text-ink-2">{body}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <form action={action}>
            {Object.entries(hidden ?? {}).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <button type="submit" className="pressable min-h-11 w-full rounded-card border-[1.5px] border-danger bg-surface px-3 text-body font-semibold break-words text-danger" data-testid={`${testId}-yes`}>
              {yes}
            </button>
          </form>
          <form method="get">
            <button type="submit" className="pressable min-h-11 w-full rounded-card bg-brand px-3 text-body font-semibold break-words text-white" data-testid={`${testId}-no`}>
              {no}
            </button>
          </form>
        </div>
      </div>
    </details>
  );
}
