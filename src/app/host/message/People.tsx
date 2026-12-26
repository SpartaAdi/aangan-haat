"use client";

import { useTranslations } from "next-intl";
import type { Recipient } from "@/lib/message/compose";

/** Whose parents: one tick per student, or one of them. First names only; without one, the parent's and the last 4 digits. */
export function People({ people, one = false, chosen, onChosen }: { people: Recipient[]; one?: boolean; chosen: string[]; onChosen: (ids: string[]) => void }) {
  const t = useTranslations("message");
  return (
    <ul className="lines rounded-card bg-surface px-3 shadow-card" data-testid="msg-people">
      {people.map((p) => (
        <li key={p.e}>
          <label className="flex min-h-13 cursor-pointer items-center gap-3 py-1">
            <input
              type={one ? "radio" : "checkbox"}
              name="person"
              value={p.e}
              checked={chosen.includes(p.e)}
              onChange={(e) => onChosen(one ? [p.e] : e.target.checked ? [...chosen, p.e] : chosen.filter((x) => x !== p.e))}
              className="size-5 shrink-0 accent-brand"
              data-testid="msg-person"
            />
            <span className="min-w-0 flex-1 break-words text-body text-ink">{p.child ?? t("noName", { parent: p.parent ?? "", tail: p.tail })}</span>
            <span className="shrink-0 text-small text-ink-2">{t(p.app ? "onApp" : "onWhatsApp")}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
