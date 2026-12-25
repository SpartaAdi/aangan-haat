"use client";

import { DateField } from "@/components/aangan/DateField";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheet";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { AGE_BANDS, type AgeBand } from "@/lib/roster/batch-name";
import { DISCOUNT_PCTS, discountValid, feeAfterDiscount, REASON_KEYS, REASON_MAX } from "@/lib/roster/discount";
import type { RosterRow } from "@/lib/roster/load";
import { CHILD_NAME_MAX, NAME_MAX, nameOk } from "@/lib/roster/phone";
import { formatINR } from "@/lib/rules/format";
import { addDays, indiaToday, type IsoDate } from "@/lib/attendance/rules";
import { dayMonth } from "@/lib/attendance/format";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveStudent, type StudentChanges } from "../batches/actions";
import type { RosterBatch } from "./StudentRow";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/**
 * What changes rarely on a student: names and age group, days, joining date, discount, trial or active. Opened from the
 * student card; one Save for all of it (S7d), and closing with something unsaved asks first.
 */
export function StudentEdit({ row, batch, locale, discounts, onClose }: { row: RosterRow; batch: RosterBatch; locale: Locale; discounts: boolean; onClose: (saved: boolean) => void }) {
  const t = useTranslations("roster");
  const tw = useTranslations("when");
  const router = useRouter();
  const ids = useId();
  const s = row.student;
  const [pending, start] = useTransition();
  const [pct, setPct] = useState<number | null>(row.discount_pct);
  const [off, setOff] = useState<number | null>(row.discount_off);
  const [offMode, setOffMode] = useState(row.discount_off !== null);
  const [reason, setReason] = useState<string | null>(row.discount_reason);
  const [reasonOther, setReasonOther] = useState(row.discount_reason !== null && !(REASON_KEYS as readonly string[]).includes(row.discount_reason));
  const [names, setNames] = useState({ parent: s.parent_name ?? "", child: s.child_first_name ?? "", age: s.age_band as AgeBand });
  const [days, setDaysPicked] = useState<number[]>(row.days);
  const [dayOver, setDayOver] = useState<{ live: number; capacity: number } | null>(null);
  const [status, setStatusPicked] = useState(row.status);
  const [problem, setProblem] = useState<{ text: string; sig: string } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  // S6c: joining date (Aditya, 10 Dec). Earlier → earlier classes can be marked; later than a saved mark → refused.
  const today = indiaToday();
  const [joined, setJoinedPicked] = useState(row.joined_on);
  const joinedMin = row.joined_on < addDays(today, -60) ? row.joined_on : addDays(today, -60);
  const daysChanged = days.length !== row.days.length || days.some((d) => !row.days.includes(d));
  const adults = batch.age_band === "adults";
  const title = s.child_first_name ?? s.parent_name ?? t("nameMissing");
  const finalFee = feeAfterDiscount(batch.fee, pct, offMode ? off : null);
  const reasonWords = reason ? ((REASON_KEYS as readonly string[]).includes(reason) ? t(`reasons.${reason as "sibling"}`) : reason) : null;

  // S7d: one Save for status, joining date, days, discount and names (Aditya, 11 Dec). Only changed parts are sent;
  // the database saves them all or none. Invite, copy, stop link and remove stay instant.
  const parent = names.parent.trim();
  const child = adults ? "" : names.child.trim();
  const showDays = status !== "left" && batch.days.length > 1;
  const disc = { pct: offMode ? null : pct, off: offMode ? off : null, reason: pct !== null || (offMode && off !== null) ? (reason?.trim() || null) : null };
  const changes: StudentChanges = {};
  if (status !== row.status) changes.status = status;
  if (joined !== row.joined_on) changes.joined_on = joined;
  if (showDays && daysChanged) changes.days = days;
  if (disc.pct !== row.discount_pct || disc.off !== row.discount_off || disc.reason !== row.discount_reason) changes.discount = disc;
  // An empty parent name keeps the saved one (as before), so it is not a change on its own.
  const parentChanged = parent !== "" && parent !== (s.parent_name ?? "");
  const childChanged = !adults && child !== (s.child_first_name ?? "");
  if (parentChanged || childChanged || names.age !== s.age_band) changes.details = { parent_name: parent, child_first_name: child, age_band: names.age };
  const dirty = Object.keys(changes).length > 0;
  // A problem belongs to the changes it was about: editing anything hides it.
  const sig = JSON.stringify(changes);
  const shownProblem = problem && problem.sig === sig ? problem.text : null;

  const check = (): string | null => {
    if (changes.joined_on !== undefined && (joined > today || joined < joinedMin)) return t("joinedRangeEdit", { from: dayMonth(joinedMin as IsoDate, locale) });
    if (changes.days !== undefined && !days.length) return t("daysNeedOne");
    if (changes.discount !== undefined && !discountValid(batch.fee, disc)) return t("badDiscount");
    if (changes.details !== undefined) {
      if (parent && !nameOk(parent)) return t("needName");
      if (child && (!nameOk(child, CHILD_NAME_MAX) || /\d/.test(child))) return t("badChild");
    }
    return null;
  };

  const save = (allowOver: boolean) => {
    if (!dirty) return;
    const bad = check();
    if (bad) return setProblem({ text: bad, sig });
    start(async () => {
      // No internet: the sheet stays with every typed word (R2b), instead of the "something went wrong" screen.
      const r = await saveStudent(batch.id, row.enrollment_id, batch.fee, changes, allowOver).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok && r.problem === "over") return setDayOver({ live: r.live, capacity: r.capacity });
      setDayOver(null);
      if (!r.ok && r.problem === "marks") return setProblem({ text: t("joinedBlocked", { date: dayMonth(r.first as IsoDate, locale) }), sig });
      if (!r.ok) return setProblem({ text: t("failed"), sig });
      void notify(t("detailsSaved"));
      router.refresh();
      onClose(true);
    });
  };

  // Closing with unsaved changes asks first (drag down, tap outside, Back).
  const close = (o: boolean) => {
    if (o) return;
    if (dirty && !pending) return setDiscarding(true);
    onClose(false);
  };

  return (
    <>
      <BottomSheet
        open={!discarding && dayOver === null}
        onOpenChange={close}
        title={title}
        description={batch.name}
        footer={
          <div className="pb-3">
            {shownProblem && (
              <p role="alert" className="mb-3 text-body font-semibold text-danger" data-testid="student-problem">
                {shownProblem}
              </p>
            )}
            <Button type="button" onClick={() => save(false)} disabled={!dirty || pending} aria-busy={pending} data-testid="save-student">
              {pending && dirty ? t("saving") : t("saveChanges")}
            </Button>
          </div>
        }
      >
        {/* S7d: nothing in the sheet changes while a Save is on its way, so no pick is lost when it closes. */}
        <fieldset disabled={pending} className="m-0 min-w-0 space-y-6 border-0 p-0 pb-4">
          <section className="space-y-3">
            <h3 className="text-body font-semibold text-ink">{t("details")}</h3>
            <div>
              <label htmlFor={`${ids}-pn`} className="mb-1 block text-small font-semibold text-ink-2">{adults ? t("adultName") : t("parentName")}</label>
              <input id={`${ids}-pn`} data-testid="edit-name" value={names.parent} maxLength={NAME_MAX} onChange={(e) => setNames({ ...names, parent: e.target.value })} className={input} />
            </div>
            {!adults && (
              <div>
                <label htmlFor={`${ids}-cn`} className="mb-1 block text-small font-semibold text-ink-2">{t("childName")}</label>
                <input id={`${ids}-cn`} value={names.child} maxLength={CHILD_NAME_MAX} onChange={(e) => setNames({ ...names, child: e.target.value })} className={input} />
              </div>
            )}
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ageBand")}>
              {AGE_BANDS.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={names.age === a} onClick={() => setNames({ ...names, age: a })} className={chip(names.age === a)}>
                  {a === "adults" ? t("adults") : a.replace("-", "–")}
                </button>
              ))}
            </div>
          </section>

          {showDays && (
            <section>
              <h3 className="text-body font-semibold text-ink">{t("studentDaysTitle")}</h3>
              <p className="mb-2 text-small text-ink-3" data-testid="days-note">{t("daysNote")}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("studentDaysTitle")}>
                {batch.days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={days.includes(d)}
                    data-testid={`day-${d}`}
                    onClick={() => setDaysPicked(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b))}
                    className={cn(chip(days.includes(d)), "min-w-14")}
                  >
                    {tw(`d${d}` as "d1")}
                  </button>
                ))}
              </div>
              {!days.length && <p className="mt-2 text-small font-semibold text-warn-ink" role="alert">{t("daysNeedOne")}</p>}
            </section>
          )}

          {discounts && (
          <section data-testid="discount-part">
            <h3 className="mb-2 text-body font-semibold text-ink">{t("discountTitle")}</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={pct === null && !offMode} onClick={() => { setPct(null); setOffMode(false); setOff(null); setReason(null); }} className={chip(pct === null && !offMode)}>
                {t("noDiscount")}
              </button>
              {DISCOUNT_PCTS.map((p) => (
                <button key={p} type="button" aria-pressed={!offMode && pct === p} data-testid={`pct-${p}`} onClick={() => { setPct(p); setOffMode(false); setOff(null); }} className={cn(chip(!offMode && pct === p), "min-w-14")}>
                  {t("pct", { n: p })}
                </button>
              ))}
              <button type="button" aria-pressed={offMode} onClick={() => { setOffMode(true); setPct(null); }} className={chip(offMode)}>
                {t("off")}
              </button>
            </div>
            {offMode && (
              <div className="mt-2">
                <label htmlFor={`${ids}-off`} className="mb-1 block text-small font-semibold text-ink-2">{t("offLabel")}</label>
                <input id={`${ids}-off`} inputMode="numeric" pattern="[0-9]*" value={off === null ? "" : String(off)} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 6); setOff(d ? Number(d) : null); }} className={input} />
              </div>
            )}
            {(pct !== null || offMode) && (
              <>
                <h4 className="mt-3 mb-2 text-small font-semibold text-ink-2">{t("reasonTitle")}</h4>
                <div className="flex flex-wrap gap-2">
                  {REASON_KEYS.map((k) => (
                    <button key={k} type="button" aria-pressed={reason === k} data-testid={`reason-${k}`} onClick={() => { setReason(reason === k ? null : k); setReasonOther(false); }} className={chip(reason === k)}>
                      {t(`reasons.${k}`)}
                    </button>
                  ))}
                  <button type="button" aria-pressed={reasonOther} onClick={() => { setReasonOther(!reasonOther); setReason(null); }} className={chip(reasonOther)}>
                    {t("reasonOther")}
                  </button>
                </div>
                {reasonOther && (
                  <input aria-label={t("reasonOther")} value={reason ?? ""} maxLength={REASON_MAX} onChange={(e) => setReason(e.target.value)} className={cn(input, "mt-2")} />
                )}
              </>
            )}
            <p className="mt-3 font-display text-h2 text-ink" data-testid="fee-preview">
              {finalFee === batch.fee && pct === null && !offMode
                ? formatINR(batch.fee, locale)
                : t("feeLine", { fee: formatINR(batch.fee, locale), final: formatINR(finalFee, locale) })}
              {reasonWords && <span className="ml-2 text-small font-semibold text-ink-2">· {reasonWords}</span>}
            </p>
          </section>
          )}

          <section data-testid="joined-section">
            <DateField label={t("joinedLabel")} labelClassName="block text-body font-semibold text-ink" value={joined} min={joinedMin} max={today} required onValue={(v) => setJoinedPicked(v || row.joined_on)} data-testid="edit-joined" />
            <p className="mt-1.5 text-small text-ink-3">{t("joinedEditHint")}</p>
          </section>

          {status !== "left" && (
          <section>
            <h3 className="mb-2 text-body font-semibold text-ink">{t("statusTitle")}</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("statusTitle")}>
              {(["trial", "active"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={status === st}
                  data-testid={`status-${st}`}
                  onClick={() => setStatusPicked(st)}
                  className={chip(status === st)}
                >
                  {t(`status.${st}`)}
                </button>
              ))}
            </div>
          </section>
          )}
        </fieldset>
      </BottomSheet>
      <ConfirmSheet
        open={dayOver !== null}
        onOpenChange={(o) => !o && setDayOver(null)}
        title={t("dayOverTitle")}
        body={t("dayOverBody", { live: dayOver?.live ?? 0, capacity: dayOver?.capacity ?? 0 })}
        confirm={t("overYes")}
        cancel={t("cancel")}
        pending={pending}
        onConfirm={() => save(true)}
      />
      <ConfirmSheet
        open={discarding}
        onOpenChange={setDiscarding}
        title={t("discardTitle")}
        body={t("discardBody")}
        confirm={t("discard")}
        cancel={t("keepEditing")}
        danger
        stayOpen
        onConfirm={() => {
          setDiscarding(false);
          onClose(false);
        }}
      />
    </>
  );
}
