"use client";

import { Copy, MessageCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheet";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { AGE_BANDS, type AgeBand } from "@/lib/roster/batch-name";
import { DISCOUNT_PCTS, discountValid, feeAfterDiscount, REASON_KEYS, REASON_MAX } from "@/lib/roster/discount";
import type { RosterRow } from "@/lib/roster/load";
import { CHILD_NAME_MAX, NAME_MAX, nameOk, showPhone } from "@/lib/roster/phone";
import { formatINR } from "@/lib/rules/format";
import { addDays, indiaToday, type IsoDate } from "@/lib/attendance/rules";
import { dayMonth } from "@/lib/attendance/format";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { deleteStudent, makeInvite, revokeInvite, saveStudent, type StudentChanges } from "../actions";
import type { RosterBatch } from "./RosterView";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/** Copies text produced after an await. iPhone Safari needs the ClipboardItem-with-a-promise form for that. */
async function copyLater(make: () => Promise<string | null>): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      let ok = true;
      const blob = make().then((s) => {
        if (!s) {
          ok = false;
          throw new Error("no text");
        }
        return new Blob([s], { type: "text/plain" });
      });
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return ok;
    }
    const s = await make();
    if (!s) return false;
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    return false;
  }
}

export function StudentSheet({ open, onOpenChange, row, batch, locale, discounts = true }: { open: boolean; onOpenChange: (o: boolean) => void; row: RosterRow; batch: RosterBatch; locale: Locale; discounts?: boolean }) {
  const t = useTranslations("roster");
  const tw = useTranslations("when");
  const appLocale = useLocale() as Locale;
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
  const [lang, setLang] = useState<"en" | "hi">(appLocale);
  const [removing, setRemoving] = useState(false);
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

  const done = (msg: string, close = false) => {
    void notify(msg);
    router.refresh();
    if (close) onOpenChange(false);
  };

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
      const r = await saveStudent(batch.id, row.enrollment_id, batch.fee, changes, allowOver);
      if (!r.ok && r.problem === "over") return setDayOver({ live: r.live, capacity: r.capacity });
      setDayOver(null);
      if (!r.ok && r.problem === "marks") return setProblem({ text: t("joinedBlocked", { date: dayMonth(r.first as IsoDate, locale) }), sig });
      if (!r.ok) return setProblem({ text: t("failed"), sig });
      done(t("detailsSaved"), true);
    });
  };

  // Closing with unsaved changes asks first (drag down, tap outside, Back).
  const close = (o: boolean) => {
    if (o) return;
    if (dirty && !pending) return setDiscarding(true);
    onOpenChange(false);
  };

  const invite = () =>
    start(async () => {
      const r = await makeInvite(batch.id, s.id, lang);
      if (!r.ok) return void notify(t(`inviteProblem.${r.problem === "paused" || r.problem === "busy" || r.problem === "confirmed" ? r.problem : "failed"}`));
      // After an await iPhone blocks window.open: go there in this tab (WhatsApp opens; Back returns here).
      // No router.refresh() first — on Safari it cancels this hand-off. The roster refreshes when she comes back.
      window.location.assign(r.whatsapp);
    });

  const copy = () =>
    start(async () => {
      let problem: string | null = null;
      const ok = await copyLater(async () => {
        const r = await makeInvite(batch.id, s.id, lang);
        if (!r.ok) {
          problem = r.problem;
          return null;
        }
        return r.text;
      });
      if (!ok) return void notify(t(`inviteProblem.${problem === "paused" || problem === "busy" || problem === "confirmed" ? problem : "failed"}`));
      done(t("copied"));
    });

  return (
    <>
      <BottomSheet
        open={open && !removing && !discarding && dayOver === null}
        onOpenChange={close}
        title={title}
        description={[s.child_first_name ? s.parent_name : null, showPhone(s.parent_phone)].filter(Boolean).join(" · ")}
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
          <section>
            <h3 className="mb-2 text-body font-semibold text-ink">{t("statusTitle")}</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("statusTitle")}>
              {(["trial", "active", "left"] as const).map((st) => (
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

          {row.makeups_month > 0 && (
            <p className="-mt-3 text-body text-ink-2" data-testid="makeups-month">
              {t("makeupsMonth", { n: row.makeups_month })}
            </p>
          )}

          <section data-testid="joined-section">
            <label htmlFor={`${ids}-joined`} className="block text-body font-semibold text-ink">
              {t("joinedLabel")}
            </label>
            <p className="mb-2 text-small text-ink-3">{t("joinedEditHint")}</p>
            <input
              id={`${ids}-joined`}
              type="date"
              data-testid="edit-joined"
              value={joined}
              min={joinedMin}
              max={today}
              onChange={(e) => setJoinedPicked(e.target.value || row.joined_on)}
              className={input}
            />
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
            <h3 className="text-body font-semibold text-ink">{t("discountTitle")}</h3>
            <p className="mb-2 text-small text-ink-3">{t("discountNote")}</p>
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

          <section>
            <h3 className="text-body font-semibold text-ink">{t("inviteTitle")}</h3>
            {s.consent_state === "parent_confirmed" ? (
              <p className="mt-1 text-body text-success-ink" data-testid="confirmed-note">{t("confirmedNote")}</p>
            ) : (
              <>
                <p className="mt-1 text-small text-ink-2">{t("inviteBody")}</p>
                {row.invite && <p className="mt-1 text-small font-semibold text-ink-3" data-testid="invite-state">{t(`inviteState.${row.invite}`)}</p>}
                <p className="mt-3 mb-1 text-small font-semibold text-ink-2">{t("inviteLang")}</p>
                <div className="flex gap-2">
                  <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} className={chip(lang === "en")}>{t("langEn")}</button>
                  <button type="button" aria-pressed={lang === "hi"} onClick={() => setLang("hi")} className={chip(lang === "hi")} lang="hi">{t("langHi")}</button>
                </div>
                <div className="mt-3 space-y-2">
                  <Button type="button" variant="whatsapp" onClick={invite} disabled={pending} data-testid="invite">
                    <MessageCircle aria-hidden />
                    {t("invite")}
                  </Button>
                  <Button type="button" variant="secondary" onClick={copy} disabled={pending} data-testid="copy-invite">
                    <Copy aria-hidden />
                    {t("copyLink")}
                  </Button>
                  {row.invite === "ok" && (
                    <button
                      type="button"
                      className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4"
                      onClick={() => start(async () => { const r = await revokeInvite(batch.id, s.id); if (r.ok) done(t("linkStopped")); else void notify(t("failed")); })}
                    >
                      {t("stopLink")}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>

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

          <button type="button" onClick={() => setRemoving(true)} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4" data-testid="remove-student">
            {t("remove")}
          </button>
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
          onOpenChange(false);
        }}
      />
      <ConfirmSheet
        open={removing}
        onOpenChange={setRemoving}
        title={t("removeTitle", { name: title })}
        body={t("removeBody")}
        confirm={t("removeYes")}
        cancel={t("cancel")}
        danger
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const r = await deleteStudent(batch.id, s.id);
            if (!r.ok) return void notify(t("failed"));
            setRemoving(false);
            done(t("removed"), true);
          })
        }
      />
    </>
  );
}
