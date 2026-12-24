"use client";

import { DateField } from "@/components/aangan/DateField";
import { RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { leaveCovers, leaveMaxTo, leaveValid } from "@/lib/attendance/notices";
import { REASONS, type Reason } from "@/lib/attendance/rules";
import { cn } from "@/lib/utils";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );
// 16px+ so iPhone doesn't zoom into the field.

/**
 * S6b · On leave (loads on first tap). From = today or later, To ≤ From + 60 days. "Covers N classes" counts only the
 * child's own class days. Optional Sick · Travel · Other. No free text.
 */
export function LeaveSheet({
  open,
  onOpenChange,
  today,
  days,
  host,
  busy,
  onSend,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  today: string;
  days: number[];
  host: string | null;
  locale: Locale;
  busy: boolean;
  onSend: (from: string, to: string, reason: Reason | null) => Promise<boolean>;
}) {
  const t = useTranslations("parentClass");
  const ta = useTranslations("attendance");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState<Reason | null>(null);
  const [failed, setFailed] = useState(false);
  const ok = leaveValid(from, to, today);
  const n = ok ? leaveCovers(days, from, to) : 0;

  const go = async () => {
    setFailed(false);
    if (!(await onSend(from, to, reason))) setFailed(true);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("leaveTitle")}
      description={host ? t("leaveBody", { host }) : t("leaveBodyNoName")}
      footer={
        <div className="space-y-2 pb-3">
          {failed && (
            <p className="flex items-center gap-2 text-body font-semibold text-danger" role="alert" data-testid="leave-failed">
              <RotateCw className="size-4" aria-hidden />
              {t("notSent")} · {t("retry")}
            </p>
          )}
          <Button type="button" onClick={() => void go()} disabled={!ok || busy} aria-busy={busy} data-testid="leave-send">
            {host ? t("leaveSend", { host }) : t("leaveSendNoName")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <div className="grid grid-cols-2 gap-3">
          <DateField
            label={t("from")}
            labelClassName="block text-small font-semibold text-ink-2"
            value={from}
            min={today}
            required
            onValue={(v) => {
              if (!v) return;
              setFrom(v);
              if (to < v || to > leaveMaxTo(v)) setTo(v);
            }}
            data-testid="leave-from"
          />
          <DateField label={t("to")} labelClassName="block text-small font-semibold text-ink-2" value={to} min={from} max={leaveMaxTo(from)} required onValue={(v) => v && setTo(v)} data-testid="leave-to" />
        </div>
        <p className="text-small text-ink-3">{t("leaveMax")}</p>
        {ok ? (
          <p className="text-body-strong text-ink" aria-live="polite" data-testid="leave-covers">
            {t("covers", { n })}
          </p>
        ) : (
          <p className="text-body font-semibold text-warn-ink" role="alert">
            {t("leaveBad")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("reasonLabel")}>
          <span className="w-full text-small font-semibold text-ink-3">{t("reasonLabel")}</span>
          {REASONS.map((k) => (
            <button key={k} type="button" aria-pressed={reason === k} onClick={() => setReason(reason === k ? null : k)} className={chip(reason === k)} data-testid={`leave-reason-${k}`}>
              {ta(`reasons.${k}`)}
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}
