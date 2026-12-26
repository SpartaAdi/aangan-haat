"use client";

import { Check, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** One parent who isn't on Aangan: first names and the last 4 digits only; the link fetches the number on the tap. */
export type WaRow = { e: string; parent: string | null; child: string | null; tail: string; tapped: boolean };

export function WaRows({ message, rows }: { message: string; rows: WaRow[] }) {
  const t = useTranslations("message");
  // "Opened" comes from the database; a tap shows it at once.
  const [opened, setOpened] = useState<string[]>(rows.filter((r) => r.tapped).map((r) => r.e));
  return (
    <ul className="lines mt-2 rounded-card bg-surface px-3 shadow-card">
      {rows.map((r) => {
        const done = opened.includes(r.e);
        return (
          <li key={r.e} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5" data-testid="msg-wa-row" data-tapped={done ? "1" : "0"}>
            <span className="min-w-[8rem] flex-1 text-body break-words text-ink">
              {r.parent ? (r.child ? t("waWho", { parent: r.parent, child: r.child }) : t("noName", { parent: r.parent, tail: r.tail })) : (r.child ?? t("noName", { parent: "", tail: r.tail }))}
            </span>
            <a
              href={`/api/message-wa?m=${message}&e=${r.e}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpened([...opened, r.e])}
              className={cn("pressable inline-flex min-h-11 items-center gap-1.5 rounded-card px-3 text-body font-semibold", done ? "bg-success-tint text-success-ink" : "border-[1.5px] border-line bg-surface text-success-ink")}
              data-testid="msg-wa-send"
            >
              {done ? <Check className="size-4" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
              {t(done ? "waDone" : "waSend")}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
