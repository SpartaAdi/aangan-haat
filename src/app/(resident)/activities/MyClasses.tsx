"use client";

import { ChevronRight, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { notify } from "@/lib/toast";
import { leaveClass } from "./actions";

// Vaul loads on first tap, keeping My activities under the 170 KB budget.
const ConfirmSheet = dynamic(() => import("@/components/aangan/ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });

export type MyClass = { id: string; batch: string; when: string; by: string; child: string | null; left: string | null };

function ClassLines({ c }: { c: MyClass }) {
  return (
    <>
      {/* The child leads: two children in one class gave two cards with the same title (S7b audit). */}
      {c.child && <span className="mb-0.5 block break-words text-small font-semibold text-brand">{c.child}</span>}
      <span className="block break-words text-body-strong text-ink">{c.batch}</span>
      <span className="mt-0.5 block break-words text-small text-ink-2">{c.by}</span>
      <span className="mt-1 flex items-start gap-1.5 break-words text-small text-ink-2">
        <Clock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
        {c.when}
      </span>
    </>
  );
}

export function MyClasses({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("myClasses");
  const router = useRouter();
  const [leaving, setLeaving] = useState<MyClass | null>(null);
  // Mount the sheet once it is asked for (its code loads then); keep it for the close animation.
  const [asked, setAsked] = useState(false);
  const [pending, start] = useTransition();
  return (
    <section className="space-y-3">
      <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
      <ul className="space-y-3" data-testid="my-classes">
        {classes.map((c) => (
          <li key={c.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-class">
            {/* S6b: a current class opens its class screen (notices to the host, own child's attendance). Its name is the
                visible text (child, class, host, time): S7b, label-in-name. */}
            {c.left ? (
              <ClassLines c={c} />
            ) : (
              <Link href={`/activities/${c.id}`} prefetch={false} className="pressable -m-1 flex items-center gap-2 rounded-chip p-1" data-testid="open-class">
                <span className="min-w-0 flex-1">
                  <ClassLines c={c} />
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
            {c.left ? (
              <p className="mt-2 text-small font-semibold text-ink-3">{c.left}</p>
            ) : (
              <button type="button" onClick={() => {
                setAsked(true);
                setLeaving(c);
              }} className="pressable mt-1 inline-flex min-h-11 items-center text-small font-semibold text-ink-2 underline underline-offset-4" data-testid="leave-class">
                {t("leave")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {asked && (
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
      )}
    </section>
  );
}
