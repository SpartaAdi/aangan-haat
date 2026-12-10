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
import { deleteStudent, makeInvite, revokeInvite, setDays, setDiscount, setJoined, setStatus, updateStudent } from "../actions";
import type { RosterBatch } from "./RosterView";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-ink-3/40 bg-surface text-ink",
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

export function StudentSheet({ open, onOpenChange, row, batch, locale }: { open: boolean; onOpenChange: (o: boolean) => void; row: RosterRow; batch: RosterBatch; locale: Locale }) {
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

  const saveDiscount = () => {
    const d = { pct: offMode ? null : pct, off: offMode ? off : null, reason: pct !== null || (offMode && off !== null) ? (reason?.trim() || null) : null };
    if (!discountValid(batch.fee, d)) return void notify(t("failed"));
    start(async () => {
      const r = await setDiscount(batch.id, row.enrollment_id, batch.fee, d.pct, d.off, d.reason);
      if (!r.ok) return void notify(t("failed"));
      done(t("discountSaved"));
    });
  };

  // A student's own days (S6a): chips limited to the batch's days, at least one; saved from today (India).
  const saveDays = (allowOver: boolean) => {
    if (!days.length) return void notify(t("daysNeedOne"));
    start(async () => {
      const r = await setDays(batch.id, row.enrollment_id, days, allowOver);
      if (!r.ok && r.problem === "over") return setDayOver({ live: r.live, capacity: r.capacity });
      if (!r.ok) return void notify(t("failed"));
      setDayOver(null);
      done(t("daysSaved"));
    });
  };

  const saveJoined = () =>
    start(async () => {
      const r = await setJoined(batch.id, row.enrollment_id, joined);
      if (!r.ok && r.problem === "marks") return void notify(t("joinedBlocked", { date: dayMonth(r.first as IsoDate, locale) }));
      if (!r.ok) return void notify(t("failed"));
      done(t("joinedSaved"));
    });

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
      <BottomSheet open={open && !removing && dayOver === null} onOpenChange={onOpenChange} title={title} description={[s.child_first_name ? s.parent_name : null, showPhone(s.parent_phone)].filter(Boolean).join(" · ")}>
        <div className="space-y-6 pb-4">
          <section>
            <h3 className="mb-2 text-body font-semibold text-ink">{t("statusTitle")}</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("statusTitle")}>
              {(["trial", "active", "left"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={row.status === st}
                  disabled={pending}
                  data-testid={`status-${st}`}
                  onClick={() =>
                    row.status !== st &&
                    start(async () => {
                      const r = await setStatus(batch.id, row.enrollment_id, st);
                      if (!r.ok) return void notify(t("failed"));
                      done(t("detailsSaved"));
                    })
                  }
                  className={chip(row.status === st)}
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
            <Button type="button" variant="secondary" size="md" className="mt-2" onClick={saveJoined} disabled={pending || joined === row.joined_on || joined > today || joined < joinedMin} data-testid="save-joined">
              {t("joinedSave")}
            </Button>
          </section>

          {row.status !== "left" && batch.days.length > 1 && (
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
              {!days.length && <p className="mt-2 text-small font-semibold text-warn" role="alert">{t("daysNeedOne")}</p>}
              <Button type="button" variant="secondary" size="md" className="mt-2" onClick={() => saveDays(false)} disabled={pending || !daysChanged || !days.length} data-testid="save-days">
                {t("daysSave")}
              </Button>
            </section>
          )}

          <section>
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
            <Button type="button" variant="secondary" size="md" className="mt-2" onClick={saveDiscount} disabled={pending} data-testid="save-discount">
              {t("saveDiscount")}
            </Button>
          </section>

          <section>
            <h3 className="text-body font-semibold text-ink">{t("inviteTitle")}</h3>
            {s.consent_state === "parent_confirmed" ? (
              <p className="mt-1 text-body text-success" data-testid="confirmed-note">{t("confirmedNote")}</p>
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
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={pending}
              onClick={() => {
                const parent = names.parent.trim();
                const child = names.child.trim();
                if (parent && !nameOk(parent)) return void notify(t("needName"));
                if (child && (!nameOk(child, CHILD_NAME_MAX) || /\d/.test(child))) return void notify(t("badChild"));
                start(async () => {
                  const r = await updateStudent(batch.id, s.id, parent, adults ? "" : child, names.age);
                  if (!r.ok) return void notify(t("failed"));
                  done(t("detailsSaved"));
                });
              }}
            >
              {t("saveDetails")}
            </Button>
          </section>

          <button type="button" onClick={() => setRemoving(true)} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4" data-testid="remove-student">
            {t("remove")}
          </button>
        </div>
      </BottomSheet>
      <ConfirmSheet
        open={dayOver !== null}
        onOpenChange={(o) => !o && setDayOver(null)}
        title={t("dayOverTitle")}
        body={t("dayOverBody", { live: dayOver?.live ?? 0, capacity: dayOver?.capacity ?? 0 })}
        confirm={t("overYes")}
        cancel={t("cancel")}
        pending={pending}
        onConfirm={() => saveDays(true)}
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
