"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

/**
 * R2a (★ R1-b) · A sheet that is already in the page: the browser's own <dialog>, filled on the server. A tap only shows
 * it, so nothing has to load first. For lists of links (a day, a batch); a form or a drag still uses BottomSheet.
 * The browser keeps focus inside, closes it on Escape and returns focus; globals.css (.quick-sheet) does look and motion.
 */
export function OpenSheet({ sheet, ...rest }: { sheet: string } & ComponentProps<"button">) {
  const open = () => {
    const d = document.getElementById(sheet) as HTMLDialogElement;
    d.showModal();
    // Focus on the sheet itself (its title is read out), not a ring around ✕ that looks like something is chosen.
    (d.firstChild as HTMLElement).focus();
  };
  return <button type="button" aria-haspopup="dialog" {...rest} onClick={open} />;
}

export function QuickSheet({ id, close, children }: { id: string; /** "Close" */ close: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <dialog
      id={id}
      className="quick-sheet"
      aria-labelledby={`${id}-title`}
      onClick={(e) => {
        const link = (e.target as Element).closest("a");
        // The list's links are plain ones: opened as a page change inside the app, unless a new tab was asked for.
        if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          router.push(link.getAttribute("href")!);
        }
        // A tap beside the sheet lands on the <dialog> itself.
        if (link || e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div tabIndex={-1} className="quick-body flex max-h-[85dvh] flex-col">
        <button type="button" aria-label={close} onClick={(e) => e.currentTarget.closest("dialog")!.close()} className="pressable absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-pill text-ink-2" data-testid="sheet-close">
          <X className="size-6" aria-hidden />
        </button>
        {children}
      </div>
    </dialog>
  );
}
