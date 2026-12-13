"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { pageContactLink } from "@/app/p/actions";

/**
 * "WhatsApp <name>" for signed-in neighbours. The number is fetched on tap (never in the page),
 * then WhatsApp opens with a pre-filled hello. location.assign, not window.open: iPhone Safari
 * blocks pop-ups opened after an await.
 */
export function ContactButton({ code, label, quiet = false }: { code: string; label: string; /** S10: a secondary text link under "Book free trial". */ quiet?: boolean }) {
  const t = useTranslations("pub");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        data-testid="whatsapp-host"
        onClick={() =>
          start(async () => {
            setProblem(null);
            const r = await pageContactLink(code);
            if (r.ok) window.location.assign(r.href);
            else setProblem(r.problem === "busy" ? t("busy") : t("unavailable"));
          })
        }
        className={
          quiet
            ? "pressable inline-flex min-h-11 w-full items-center justify-center gap-2 px-2 text-body font-semibold text-brand underline underline-offset-4 disabled:opacity-60"
            : "pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60"
        }
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="break-words">{label}</span>
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-center text-small text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
