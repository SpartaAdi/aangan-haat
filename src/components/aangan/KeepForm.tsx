"use client";

import { useActionState, useLayoutEffect, useRef, type ReactNode } from "react";

/** What a form's action answers when it couldn't save: the sentence to show and everything that was typed. */
export type Kept = { problem: string; typed: [name: string, value: string][] } | null;

/**
 * R2b · a form that keeps every word when it can't be saved (Add order, Add job). The answer brings the typed words back
 * in its own body, never in the address: they hold a name, a tower and a flat. The boxes stay plain boxes, so what was
 * typed before this code had loaded is kept too. The problem stands right above Save, where the eye is.
 */
export function KeepForm({ action, children, save, ...rest }: { action: (before: Kept, form: FormData) => Promise<Kept>; children: ReactNode; save: ReactNode; className?: string; "data-testid"?: string }) {
  const [kept, send, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    for (const [name, value] of kept?.typed ?? []) {
      const box = form.current?.elements.namedItem(name);
      if (!(box instanceof HTMLInputElement || box instanceof HTMLSelectElement) || box.type === "hidden" || box.value === value) continue;
      // The date box shows its day through React: set it the way a finger would, so the box and its words agree.
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, "value")!.set!.call(box, value);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, [kept]);
  return (
    <form ref={form} action={send} aria-busy={pending} {...rest}>
      {children}
      {kept && !pending && (
        <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="food-error">
          {kept.problem}
        </p>
      )}
      <fieldset disabled={pending} className="contents">{save}</fieldset>
    </form>
  );
}
