"use client";

import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import type { MoveChoice, MoveList } from "@/lib/roster/card";
import { notify } from "@/lib/toast";
import { AskButtons } from "../fees/AskButtons";
import { loadMoves, moveStudent } from "./actions";

/**
 * R2b · Move to another batch of the same page: pick it, read what happens to the attendance and the fee, move, tell the
 * parent. A full batch asks once more. Nothing is saved before "Move to …", and it is saved whole or not at all.
 */
export function MoveSheet({ enrollment, name, from, phone, adult, onBack, onClose }: { enrollment: string; name: string; from: string; phone: string | null; adult: boolean; onBack: () => void; onClose: () => void }) {
  const t = useTranslations("move");
  const tr = useTranslations("roster");
  const tc = useTranslations("card");
  const router = useRouter();
  const [list, setList] = useState<MoveList | null | "failed">(null);
  const [to, setTo] = useState<MoveChoice | null>(null);
  const [over, setOver] = useState<{ live: number; capacity: number } | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const busy = useRef(false);

  useEffect(() => {
    let on = true;
    void loadMoves(enrollment)
      .catch(() => null)
      .then((l) => on && setList(l ?? "failed"));
    return () => {
      on = false;
    };
  }, [enrollment]);

  const move = () => {
    if (!to || busy.current) return;
    busy.current = true;
    start(async () => {
      const r = await moveStudent(enrollment, to.id, over !== null).catch(() => ({ ok: false, problem: "failed" }) as const);
      busy.current = false;
      if (!r.ok && r.problem === "over") return setOver({ live: r.live, capacity: r.capacity });
      if (!r.ok) return void notify(r.problem === "there" ? t("there", { name, batch: to.name }) : tr("failed"));
      setDone(true);
      router.refresh();
    });
  };

  if (done && to)
    return (
      <BottomSheet open onOpenChange={(o) => !o && onClose()} title={t("done", { name, batch: to.name })} footer={<div className="pb-3"><Button type="button" variant="secondary" onClick={onClose} data-testid="move-close">{t("close")}</Button></div>}>
        <div className="space-y-4" data-testid="move-done">
          <span className="tick-in grid size-12 place-items-center rounded-pill bg-success-tint text-success-ink" aria-hidden><Check className="size-7" strokeWidth={3} /></span>
          <p className="rounded-card bg-surface p-4 text-body break-words whitespace-pre-line text-ink shadow-card select-text">{to.tell}</p>
          <AskButtons ask={{ text: to.tell, phone }} label={adult ? t("tellName", { name }) : t("tell")} testId="move-tell" />
        </div>
      </BottomSheet>
    );

  if (to) {
    const v = { name, from, to: to.name, date: list && list !== "failed" ? list.nextMonth : "" };
    return (
      <BottomSheet
        open
        onOpenChange={(o) => !o && !pending && onClose()}
        title={t("sure", { name, batch: to.name })}
        description={to.when}
        footer={
          <div className="space-y-2 pb-3">
            <Button type="button" onClick={move} disabled={pending} aria-busy={pending} data-testid="move-yes">
              {pending ? t("moving") : over ? t("overYes") : t("yes", { batch: to.name })}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setOver(null);
                setTo(null);
              }}
              data-testid="move-other"
            >
              {t("pick")}
            </Button>
          </div>
        }
      >
        <ul className="space-y-2.5 text-body text-ink" data-testid="move-facts">
          <li data-testid="move-fee" data-fee={to.fee}>{t(`fee.${to.fee}`, v)}</li>
          {to.discountGoes && <li>{t("discountGoes")}</li>}
          <li className="text-ink-2">{t("marks", { batch: from })}</li>
          {over && <li role="alert" className="rounded-card bg-wait px-4 py-3 font-semibold" data-testid="move-over">{t("over", over)}</li>}
        </ul>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open onOpenChange={(o) => !o && onClose()} title={t("title", { name })} description={t("where", { batch: from })}>
      <div className="min-h-48 space-y-3 pb-4" data-testid="move-list" aria-busy={list === null}>
        {list === "failed" ? (
          <p role="alert" className="text-body text-ink">{tc("failed")}</p>
        ) : list && list.choices.length === 0 ? (
          <p className="text-body text-ink-2">{t("nowhere")}</p>
        ) : (
          list && (
            <ul className="row-group px-4">
              {list.choices.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => setTo(b)} className="pressable flex min-h-16 w-full items-center gap-3 py-3 text-left" data-testid="move-to">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body-strong text-ink">{b.name}</span>
                      <span className="block break-words text-small text-ink-2">{b.when}</span>
                      <span className="block text-small text-ink-2">{t("seats", { live: b.live, capacity: b.capacity })}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
        <button type="button" onClick={onBack} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="move-back">
          <ArrowLeft className="size-5" aria-hidden />
          {name}
        </button>
      </div>
    </BottomSheet>
  );
}
