"use client";

import { useTranslations } from "next-intl";
import { DateField } from "@/components/aangan/DateField";
import { addDays, type IsoDate } from "@/lib/attendance/rules";
import { AHEAD_DAYS } from "@/lib/message/compose";
import { AskButtons } from "../fees/AskButtons";
import { Bubble } from "./words";

/** What Message, Change time and Extra class need only sometimes: one file, loaded when it is needed. */

/** Holiday: from and to. Both can hold a day picked before this code ran. */
export function HolidayDates({ from, to, today, onDates }: { from: IsoDate; to: IsoDate; today: IsoDate; onDates: (d: [IsoDate, IsoDate]) => void }) {
  const t = useTranslations("message");
  const end = addDays(today, AHEAD_DAYS);
  const label = "block text-body font-semibold text-ink";
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] gap-3">
      <DateField label={t("from")} labelClassName={label} name="from" min={today} max={end} value={from} onValue={(v) => onDates([v, !to || to < v ? v : to])} data-testid="msg-from" />
      <DateField label={t("to")} labelClassName={label} name="to" min={from || today} max={end} value={to} onValue={(v) => onDates([from, v])} data-testid="msg-to-date" />
    </div>
  );
}

/** Saved, but no alert went out (20 messages today): the message itself, with WhatsApp and Copy. */
export function SendItYourself({ text }: { text: string }) {
  const t = useTranslations("message");
  return (
    <>
      <Bubble>{text}</Bubble>
      <AskButtons ask={{ text, phone: null }} label={t("share")} testId="msg-share" />
    </>
  );
}

export { People } from "./People";
