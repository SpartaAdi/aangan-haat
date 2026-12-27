"use client";

import { CheckCircle2, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SetupFoot } from "@/components/aangan/onboarding/SetupFoot";
import { Ask, boxClass } from "@/components/aangan/onboarding/SetupParts";
import { cleanFssai } from "@/lib/food/rules";
import { keepWords, wordsFor } from "@/lib/onboarding/words";
import { cn } from "@/lib/utils";
import { saveFood } from "./actions";
import { useNext } from "./Foot";

/**
 * R4a · Food only: the FSSAI number and the six lines of the declaration, word for word, each ticked by hand and never
 * beforehand. "Later" keeps whichever of the two is complete; the page can't be sent without both.
 */
export function FoodStep({ page, status, number, note, agreedOn, lines, to }: { page: string; status: "none" | "pending" | "checked" | "rejected"; number: string | null; /** Why the last number wasn't accepted. */ note: string | null; agreedOn: string | null; lines: string[]; to: string }) {
  const t = useTranslations("food");
  const go = useNext(to);
  const box = useRef<HTMLInputElement>(null);
  const locked = status === "pending" || status === "checked";
  const [no, setNo] = useState(number ?? "");
  const [left, setLeft] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>(lines.map(() => false));

  useEffect(() => {
    // Digits typed before this code had loaded, or before the app was closed.
    const early = box.current?.value ?? "";
    const before = early && early !== (number ?? "") ? early : wordsFor(page).fssai;
    if (!before) return;
    setNo(before);
    keepWords(page, { fssai: before });
  }, [number, page]);

  const good = locked || !!cleanFssai(no);
  const open = agreedOn ? -1 : ticks.indexOf(false);
  const need = !good ? "fssai" : open >= 0 ? `line-${open + 1}` : null;
  const save = (partly: boolean) => saveFood(page, locked || (partly && !good) ? null : no, agreedOn || (partly && open >= 0) ? null : ticks);
  const wrong = !good && (go.tried || (left && no.trim())) ? t("errDigits") : null;

  return (
    <div className="space-y-5">
      {locked ? (
        <p className="flex items-start gap-2 text-body text-ink" data-testid="fssai-status" data-status={status}>
          {status === "checked" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <Clock className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />}
          <span className="min-w-0 break-words">
            <b className="block tabular-nums">{t("chipNo", { no: number ?? "" })}</b>
            {status === "checked" ? t("statusChecked") : t("statusPending")}
          </span>
        </p>
      ) : (
        <div>
          {note && <p className="mb-2 break-words text-small font-semibold text-danger">{note}</p>}
          <Ask need="fssai" label={t("numberLabel")} htmlFor="fssai" note={t("numberHint")} problem={wrong}>
            <input
              ref={box}
              id="fssai"
              name="fssai"
              inputMode="numeric"
              autoComplete="off"
              maxLength={17}
              value={no}
              aria-invalid={!!wrong}
              onChange={(e) => {
                setNo(e.target.value);
                keepWords(page, { fssai: e.target.value });
                go.clear();
              }}
              onBlur={() => setLeft(true)}
              className={cn(boxClass, "tracking-wider tabular-nums")}
            />
          </Ask>
          <Link href="/host/food/fssai?guide=1&from=setup" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("noNumber")}
          </Link>
        </div>
      )}
      <section>
        <h2 className="text-body font-semibold text-ink">{t("declTitle")}</h2>
        {agreedOn ? (
          <p className="mt-1 flex items-center gap-2 text-body text-success-ink" data-testid="decl-done">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden />
            {t("declDone", { date: agreedOn })}
          </p>
        ) : (
          <>
            <p className="mt-0.5 text-small text-ink-2">{t("declIntro")}</p>
            <ul className="lines mt-1" data-testid="decl-form">
              {lines.map((l, i) => (
                <li key={l} data-need={`line-${i + 1}`} className="scroll-mt-20">
                  <label className="pressable flex cursor-pointer items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      name={`l${i + 1}`}
                      checked={ticks[i]}
                      onChange={(e) => setTicks((x) => x.map((v, j) => (j === i ? e.target.checked : v)))}
                      className="mt-0.5 size-6 shrink-0 accent-brand"
                      data-testid={`decl-${i + 1}`}
                    />
                    <span className={cn("min-w-0 break-words text-body text-ink", i === 3 && "font-semibold")}>{l}</span>
                  </label>
                  {go.tried && good && open === i && (
                    <p role="alert" className="-mt-1 pb-3 pl-9 text-small font-semibold text-danger" data-testid="need-line">
                      {t("declNeeded")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <SetupFoot
        label={go.label}
        ready={!need}
        busy={go.busy}
        problem={go.problem}
        onNext={() => void go.next(need, () => save(false))}
        later={need ? { label: go.later.label, onClick: () => void go.next(null, () => save(true)) } : undefined}
      />
    </div>
  );
}
