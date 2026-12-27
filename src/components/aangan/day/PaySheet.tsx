"use client";

import { RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { saidPaid } from "@/app/(resident)/activities/actions";
import { payInfo, type PayInfo } from "@/app/(resident)/activities/pay";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";
import { PayWays } from "./PayWays";

export type PayOf = { enrollment: string; period: string; title: string; note: string };

/** R3b · Pay, from Home, My classes and Updates: one month of one child's fee, to one host. */
export function PaySheet({ open, onOpenChange, enrollment, period, title, note }: PayOf & { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("fees");
  const tc = useTranslations("common");
  const slow = useSlowWords();
  const router = useRouter();
  const [info, setInfo] = useState<PayInfo | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  // Asked for once per opening, and again on "Try again". `onOpenChange` stays the same function (PayButton).
  useEffect(() => {
    let here = true;
    payInfo(enrollment, period).then(
      (r) => {
        if (!here) return;
        if (r.state !== "done") return setInfo(r);
        // Paid or told meanwhile: the card behind is old. Show the true one.
        onOpenChange(false);
        router.refresh();
      },
      () => here && setInfo({ state: "failed" }),
    );
    return () => {
      here = false;
    };
  }, [enrollment, period, attempt, onOpenChange, router]);

  const tell = async (id: string, name: string) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const ok = await slowGuard(saidPaid(id, true), slow).catch(() => false);
    sending.current = false;
    setBusy(false);
    if (!ok) return void notify(t("failed"));
    onOpenChange(false);
    void notify(t("toldHost", { name }), {
      duration: 5000,
      action: {
        label: tc("undo"),
        onClick: () =>
          void slowGuard(saidPaid(id, false), slow)
            .catch(() => false)
            .then((back) => (void notify(back ? t("untold") : t("failed")), router.refresh())),
      },
    });
    router.refresh();
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={title} description={note}>
      <div className="pb-safe min-h-56" data-testid="pay-sheet" aria-busy={!info}>
        {!info && (
          <div className="space-y-2" aria-hidden>
            <div className="h-[52px] rounded-card bg-ink/5" />
            <div className="h-28 rounded-card bg-ink/5" />
          </div>
        )}
        {info?.state === "failed" && (
          <button
            type="button"
            onClick={() => {
              setInfo(null);
              setAttempt((n) => n + 1);
            }}
            className="pressable flex min-h-12 w-full items-center gap-2 rounded-card bg-danger-tint px-4 text-left text-body font-semibold text-danger"
            role="alert"
            data-testid="pay-retry"
          >
            <RotateCw className="size-5 shrink-0" aria-hidden />
            {tc("tryAgain")}
          </button>
        )}
        {info?.state === "due" && (
          <div className="space-y-3">
            {info.item.line !== info.item.amount && <p className="break-words text-body text-ink-2" data-testid="parent-due-line">{info.item.line}</p>}
            <PayWays item={info.item} name={info.host ?? t("theHost")} busy={busy} onPaid={() => void tell(info.item.id, info.host ?? t("theHost"))} />
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
