"use client";

import { useActionState, useEffect, useLayoutEffect, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";

/** What a form's action answers when it couldn't save: the sentence to show and everything that was typed. */
export type Kept = { problem: string; typed: [name: string, value: string][] } | null;

/**
 * R5a · Save without a network. A form's own action then throws, the "Something went wrong" screen takes the form's place
 * and every typed word is gone. So Save runs here: what throws comes back as a sentence, and the boxes stay as they are.
 * Before this code has loaded the plain form action still works.
 */
function useSave(run: (form: FormData) => Promise<Kept | void>, failed: string) {
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    start(async () => {
      try {
        setProblem((await run(form))?.problem ?? null);
      } catch (err) {
        // Saved: the action sends her on to the next screen, and Next tells that by throwing. (Its own helper for this,
        // unstable_rethrow, would travel with every page of the app.)
        if ((err as { digest?: string } | null)?.digest?.startsWith("NEXT_")) throw err;
        setProblem(failed);
      }
    });
  };
  return { problem, pending, onSubmit };
}

function Problem({ children }: { children: ReactNode }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    line.current?.scrollIntoView({ block: "nearest" }); // newer Chrome returns a promise here: never hand it to React
  }, []);
  return (
    <p ref={line} role="alert" className="scroll-mb-28 rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="food-error">
      {children}
    </p>
  );
}

/** A form of a server page whose action goes on to another screen, or back here with what is wrong in the address. */
export function SafeForm({ action, failed, children, ...rest }: Omit<ComponentProps<"form">, "action"> & { action: (form: FormData) => Promise<void>; failed: string }) {
  const { problem, pending, onSubmit } = useSave(action, failed);
  return (
    <form action={action} onSubmit={onSubmit} aria-busy={pending} {...rest}>
      {children}
      {problem && !pending && <Problem>{problem}</Problem>}
    </form>
  );
}

/**
 * R2b · a form that keeps every word when it can't be saved (Add order, Add job). The answer brings the typed words back
 * in its own body, never in the address: they hold a name, a tower and a flat. The boxes stay plain boxes, so what was
 * typed before this code had loaded is kept too. The problem stands right above Save, where the eye is.
 */
export function KeepForm({ action, failed, children, save, ...rest }: { action: (before: Kept, form: FormData) => Promise<Kept>; failed: string; children: ReactNode; save: ReactNode; className?: string; "data-testid"?: string }) {
  const [early, send, sending] = useActionState(action, null);
  const late = useSave((form) => action(null, form), failed);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    for (const [name, value] of early?.typed ?? []) {
      const box = form.current?.elements.namedItem(name);
      if (!(box instanceof HTMLInputElement || box instanceof HTMLSelectElement) || box.type === "hidden" || box.value === value) continue;
      // The date box shows its day through React: set it the way a finger would, so the box and its words agree.
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, "value")!.set!.call(box, value);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, [early]);
  const pending = sending || late.pending;
  const problem = late.problem ?? early?.problem;
  return (
    <form ref={form} action={send} onSubmit={late.onSubmit} aria-busy={pending} {...rest}>
      {children}
      {problem && !pending && <Problem>{problem}</Problem>}
      <fieldset disabled={pending} className="contents">{save}</fieldset>
    </form>
  );
}
