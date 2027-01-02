"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * F3 (A20, ★ R5b-a) · "Cancel" at the top left of a new person's sign-up asks first. The thumb goes there by habit,
 * meaning "one step back", and until now that one tap deleted the half-made account without a word.
 * The sheet is the browser's own <dialog> and is already in the page: a tap only shows it. "Go on" is the big button
 * and has the focus; a tap beside the sheet or Escape also goes on. `children` is the way out: a plain form, drawn on
 * the server, that posts to cancelSignIn. The words come from the server too (no message list on the phone).
 */
export function StopAsk({ cancel, title, lines, goOn, children }: { cancel: string; title: string; lines: string[]; goOn: string; children: ReactNode }) {
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()} className="pressable -ml-2 min-h-11 rounded-pill px-2 text-body font-semibold text-brand" data-testid="signin-cancel">
        {cancel}
      </button>
      <dialog ref={sheet} className="quick-sheet" aria-labelledby="stop-ask-title" data-testid="stop-ask" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="quick-body px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <h2 id="stop-ask-title" className="font-display text-h2 text-ink">
            {title}
          </h2>
          {lines.map((line) => (
            <p key={line} className="mt-2 text-body text-ink-2">
              {line}
            </p>
          ))}
          <Button className="mt-5" onClick={() => sheet.current?.close()} data-testid="stop-go-on">
            {goOn}
          </Button>
          {children}
        </div>
      </dialog>
    </>
  );
}
