"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import type { SaidWords } from "./fee-said";

const load = () => import(/* webpackChunkName: "notes" */ "./fee-said");

/** One tap, one word to the host. A second tap while the first is on its way does nothing. */
export function SaidButton({ due, said, words, onDone, className, testId, children }: { due: string; said: boolean; words: SaidWords; /** In the Pay sheet: close it. The message then carries Undo. */ onDone?: () => void; className: string; testId: string; children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState<boolean | null>(false); // null = there was no network
  const sending = useRef(false);
  return (
    <button
      type="button"
      disabled={!!busy}
      aria-busy={!!busy}
      onPointerDown={() => void load().catch(() => 0)}
      onClick={async () => {
        if (sending.current) return;
        sending.current = true;
        setBusy(true);
        try {
          await (await load()).sayPaid(due, said, words, () => (onDone?.(), router.refresh()), !!onDone);
        } catch {
          // The file didn't come. A fresh page brings it, but not without a network: then the button says so (R5a).
          if (navigator.onLine) location.reload();
          sending.current = false;
          return setBusy(null);
        }
        sending.current = false;
        setBusy(false);
      }}
      className={className}
      data-testid={testId}
    >
      {busy === null ? words.failed : children}
    </button>
  );
}
