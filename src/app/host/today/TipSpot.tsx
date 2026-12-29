"use client";

import { Lightbulb } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AskCard, askNo } from "@/components/aangan/prompts/AskCard";
import { claimTip, closeTip } from "@/lib/prompts/tip";

export type TipWords = { title: string; body: string };

/** R4b · one published tip at the end of a quiet Today, at most every 15 days. Its words stand there in full. */
export function TipSpot({ title, body }: TipWords) {
  const t = useTranslations("insights");
  // This part only ever runs on the phone (TodaySpot), so the visit's place can be asked for right away.
  const [open, setOpen] = useState(claimTip);
  if (!open) return null;
  return (
    <AskCard
      icon={<Lightbulb />}
      title={
        <>
          <span className="block text-small font-semibold text-ink-2">{t("tipTitle")}</span>
          {title}
        </>
      }
      note={body}
      data-testid="today-tip"
    >
      <button type="button" onClick={() => (closeTip(), setOpen(false))} className={askNo} data-testid="tip-ok">
        {t("tipOk")}
      </button>
      <Link href="/host/tips" prefetch={false} className={askNo} data-testid="tip-all">
        {t("seeAll")}
      </Link>
    </AskCard>
  );
}
