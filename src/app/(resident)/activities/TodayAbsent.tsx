"use client";

import { RotateCw, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/adapters/analytics/track";
import { indiaMinutes, toMinutes } from "@/lib/attendance/rules";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";
import { cancelNotice, sendNotice } from "./actions";

export type TodayInfo = {
  /** Today's class end ("HH:MM", today's time change included). */
  end: string;
  /** Minutes since midnight, India, when the server rendered (the client clock takes over). */
  nowMin: number;
  /** India date of "today" on the server. */
  today: string;
  /** Today's open "Absent today" notice, if any. */
  notice: string | null;
  host: string | null;
};

/**
 * S10e Part A · "Absent today" on the My activities card (2 taps from Home instead of 3). Shown only on a day the
 * child is expected and not cancelled (the server decides; `notice_send` refuses a cancelled day too), until the
 * class ends. After sending: one line + Undo, on the card (Aditya, 16 Dec 2026). Reasons stay on the class page.
 */
export function TodayAbsent({ enrollment, info }: { enrollment: string; info: TodayInfo }) {
  const t = useTranslations("parentClass");
  const tm = useTranslations("myClasses");
  const slow = useSlowWords();
  const [nowMin, setNowMin] = useState(info.nowMin);
  const [notice, setNotice] = useState<string | null>(info.notice);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // The button follows the clock (it goes when the class ends); first tick at once (a page kept open overnight).
  useEffect(() => {
    const tick = () => setNowMin(indiaMinutes());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);

  if (nowMin >= toMinutes(info.end)) return null;

  const undo = async (id: string) => {
    setBusy(true);
    const ok = await slowGuard(cancelNotice(id), slow).catch(() => false);
    setBusy(false);
    if (!ok) return void notify(t("failed"));
    setNotice(null);
    void notify(t("undone"), { duration: 2000 });
  };

  const send = async () => {
    setBusy(true);
    setFailed(false);
    const r = await slowGuard(sendNotice(enrollment, "absent", info.today, null, null, null), slow).catch(() => ({ ok: false as const }));
    setBusy(false);
    if (!r.ok) return void setFailed(true);
    track("notice_sent", { kind: "absent" });
    setNotice(r.notice.id);
  };

  if (notice)
    return (
      <div className="swap-in mt-3 flex flex-wrap items-center gap-x-3 border-t border-line pt-2" data-testid="card-absent-sent" aria-live="polite">
        <p className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{info.host ? tm("absentSent", { host: info.host }) : tm("absentSentNoName")}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void undo(notice)}
          className="pressable inline-flex min-h-11 shrink-0 items-center px-1 text-body font-semibold text-brand underline underline-offset-4 disabled:opacity-60"
          data-testid="card-absent-undo"
        >
          {t("undo")}
        </button>
      </div>
    );

  return (
    <div className="mt-3 space-y-2">
      <Button type="button" variant="secondary" className="justify-start" disabled={busy} aria-busy={busy} onClick={() => void send()} data-testid="card-absent">
        <UserX aria-hidden />
        {t("btnAbsent")}
      </Button>
      {failed && (
        <button
          type="button"
          onClick={() => void send()}
          className="pressable inline-flex min-h-11 w-full items-center gap-2 rounded-chip bg-danger-tint px-3 text-left text-body font-semibold text-danger"
          role="alert"
          data-testid="card-absent-retry"
        >
          <RotateCw className="size-4 shrink-0" aria-hidden />
          {t("notSent")} · {t("retry")}
        </button>
      )}
    </div>
  );
}
