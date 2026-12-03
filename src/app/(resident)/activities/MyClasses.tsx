"use client";

import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheet";
import { notify } from "@/lib/toast";
import { leaveClass } from "./actions";

export type MyClass = { id: string; batch: string; when: string; by: string; child: string | null; left: string | null };

export function MyClasses({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("myClasses");
  const router = useRouter();
  const [leaving, setLeaving] = useState<MyClass | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="space-y-3">
      <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
      <ul className="space-y-3" data-testid="my-classes">
        {classes.map((c) => (
          <li key={c.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-class">
            <p className="break-words text-body-strong text-ink">{c.batch}</p>
            <p className="mt-0.5 break-words text-small text-ink-2">{c.by}</p>
            <p className="mt-1 flex items-start gap-1.5 break-words text-small text-ink-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
              {c.when}
            </p>
            {c.child && <p className="mt-1 text-small text-ink-2">{c.child}</p>}
            {c.left ? (
              <p className="mt-2 text-small font-semibold text-ink-3">{c.left}</p>
            ) : (
              <button type="button" onClick={() => setLeaving(c)} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4" data-testid="leave-class">
                {t("leave")}
              </button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmSheet
        open={!!leaving}
        onOpenChange={(o) => !o && setLeaving(null)}
        title={leaving ? t("leaveTitle", { batch: leaving.batch }) : ""}
        body={t("leaveBody")}
        confirm={t("leaveYes")}
        cancel={t("cancel")}
        danger
        pending={pending}
        onConfirm={() =>
          leaving &&
          start(async () => {
            const ok = await leaveClass(leaving.id);
            if (!ok) return void notify(t("failed"));
            setLeaving(null);
            void notify(t("left"));
            router.refresh();
          })
        }
      />
    </section>
  );
}
