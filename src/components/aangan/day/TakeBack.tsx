"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Notice } from "@/lib/attendance/notices";
import { loadNotes as load } from "./load-notes";
import type { TakeBackWords } from "./notes";

/** "I'm coming after all" / "Cancel leave". What talks to the server loads with the tap. */
export function TakeBack({ enrollment, note, today, words, text, className, testId }: { enrollment: string; note: Notice; today: string; words: TakeBackWords; text: string; className: string; testId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onPointerDown={() => void load().catch(() => 0)}
      onClick={async () => {
        setBusy(true);
        try {
          await (await load()).takeBack(enrollment, note, today, words, () => router.refresh());
        } catch {
          location.reload(); // The file didn't come: a fresh page shows what is true and brings it.
        }
        setBusy(false);
      }}
      className={className}
      data-testid={testId}
    >
      {text}
    </button>
  );
}
