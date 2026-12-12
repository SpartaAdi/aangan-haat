"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { notify } from "@/lib/toast";
import { leaveClass } from "../actions";

// Vaul loads on first tap.
const ConfirmSheet = dynamic(() => import("@/components/aangan/ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });

/**
 * S9c C-1: "Remove us from this class" lives only here, at the bottom of the class page, behind a confirm. It used to
 * sit on every card in My activities, easy to tap by mistake.
 */
export function RemoveFromClass({ enrollment, batch }: { enrollment: string; batch: string }) {
  const t = useTranslations("myClasses");
  const router = useRouter();
  const [open, setOpen] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="border-t border-line pt-4 text-center">
      <button type="button" onClick={() => setOpen(true)} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-ink-2 underline underline-offset-4" data-testid="leave-class">
        {t("leave")}
      </button>
      {open !== null && (
        <ConfirmSheet
          open={open}
          onOpenChange={setOpen}
          title={t("leaveTitle", { batch })}
          body={t("leaveBody")}
          confirm={t("leaveYes")}
          cancel={t("cancel")}
          danger
          pending={pending}
          onConfirm={() =>
            start(async () => {
              if (!(await leaveClass(enrollment))) return void notify(t("failed"));
              setOpen(false);
              void notify(t("left"));
              router.push("/activities");
              router.refresh();
            })
          }
        />
      )}
    </div>
  );
}
