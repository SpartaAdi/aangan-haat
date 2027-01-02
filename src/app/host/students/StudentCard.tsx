"use client";

import { Check, ChevronRight, LogOut, MessageCircle, Pencil, Repeat, RotateCcw, Send, Trash2, UserPlus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheet";
import { CopyIcon } from "@/components/aangan/CopyIcon";
import { NewTag } from "@/components/aangan/NewTag";
import { Segmented } from "@/components/aangan/Segmented";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import type { Locale } from "@/i18n/config";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyLater } from "@/lib/copy-later";
import type { PayItem } from "@/lib/fees/pay";
import type { StudentCardData } from "@/lib/roster/card";
import { onTap } from "@/lib/on-tap";
import type { RosterRow } from "@/lib/roster/load";
import { showPhone } from "@/lib/roster/phone";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { deleteStudent, makeInvite, revokeInvite, saveStudent } from "../batches/actions";
import { openTool } from "../features/actions";
import { AskButtons } from "../fees/AskButtons";
import { PayNote } from "../fees/PaidBar";
import { PaidBar, PayButtons, usePay, type Pay } from "../fees/usePay";
import { loadCard } from "./actions";
import type { RosterBatch } from "./StudentRow";

// What a second tap opens loads then.
const StudentEdit = onTap(() => import("./sheets").then((m) => m.StudentEdit));
const MoveSheet = onTap(() => import("./sheets").then((m) => m.MoveSheet));
// R4b: only a wide screen ever loads it.
const Beside = onTap(() => import("./Beside").then((m) => m.Beside));

const WIDE = "(min-width: 1024px)";
const onWide = (f: () => void) => {
  const q = matchMedia(WIDE);
  q.addEventListener("change", f);
  return () => q.removeEventListener("change", f);
};
const isWide = () => matchMedia(WIDE).matches;

const box = "rounded-card bg-surface p-4 shadow-card";
const quiet = "pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-ink-2 underline underline-offset-4";
const tag = "inline-flex items-center gap-1 rounded-chip px-2.5 py-1 text-small font-semibold";

/**
 * ★2 · The student card, the same from every name (Fees, Today, Students, a batch): the fee and how it was paid, this
 * month, the parent's WhatsApp, move, left. What the caller already knows (`fee`, or `row` and `batch`) shows at once;
 * the rest is read when it opens. Names, days, joining date and discount are one tap further, with their own Save.
 * `beside` (R4b, Students only): on a wide screen the card stands next to the list instead of over it. Same card, same
 * reads, same rights: only what holds it changes, also when the window is made narrower or a tablet is turned.
 */
export function StudentCard({ enrollment, name, fee, row: seedRow, batch: seedBatch, beside = false, onClose }: { enrollment: string; name: string; fee?: PayItem; row?: RosterRow; batch?: RosterBatch; beside?: boolean; onClose: () => void }) {
  const t = useTranslations("card");
  const tr = useTranslations("roster");
  const tf = useTranslations("fees");
  const tc = useTranslations("common");
  const te = useTranslations("extraTools");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [data, setData] = useState<StudentCardData | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<"card" | "edit" | "move" | "remove">("card");
  const [lang, setLang] = useState<"en" | "hi">(locale);
  const [pending, start] = useTransition();
  const periods = useRef<string[]>(fee?.period ? [fee.period] : []);
  const turn = useRef(0);
  const wide = useSyncExternalStore(onWide, isWide, () => false) && beside;

  const load = useCallback(() => {
    const mine = ++turn.current;
    return loadCard(enrollment, periods.current)
      .catch(() => null)
      .then((d) => {
        // Only the newest answer counts: an older one could still say "not paid".
        if (mine !== turn.current) return;
        setFailed(!d);
        if (d) setData(d);
      });
  }, [enrollment]);
  useEffect(() => {
    void load();
    // Back from WhatsApp: the parent may have joined or paid meanwhile.
    const back = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [load]);

  const pay = usePay("card", (p) => {
    const period = [fee, data?.fee, ...(data?.others ?? [])].find((i) => i?.id === p.id)?.period;
    if (period && !periods.current.includes(period)) periods.current = [periods.current[0] ?? data?.fee?.period ?? period, ...periods.current.slice(1), period];
    return load();
  });

  const row = data?.row ?? seedRow ?? null;
  const batch = data?.batch ?? seedBatch ?? null;
  const s = row?.student;
  const adult = s?.age_band === "adults";
  const title = s ? (s.child_first_name ?? s.parent_name ?? tr("nameMissing")) : name;
  const main = data ? data.fee : (fee ?? null);
  const changed = (words: string, undo?: () => void) => {
    void notify(words, undo ? { duration: 6000, action: { label: tc("undo"), onClick: undo } } : {});
    void load();
    router.refresh();
  };

  /** Active, trial or left in one tap, with Undo: it goes back to what it was. */
  const setStatus = (to: RosterRow["status"], words: string) => {
    if (!row || !batch) return;
    const was = row.status;
    const go = (status: RosterRow["status"], back: boolean) => saveStudent(batch.id, enrollment, batch.fee, { status }, back).catch(() => ({ ok: false }) as const);
    start(async () => {
      if (!(await go(to, false)).ok) return void notify(tr("failed"));
      changed(words, async () => {
        if (!(await go(was, true)).ok) return void notify(tr("failed"));
        void load();
        router.refresh();
      });
      if (to === "left") onClose();
    });
  };

  const inviteFailed = (p?: string | null) => void notify(tr(`inviteProblem.${p === "paused" || p === "busy" || p === "confirmed" ? p : "failed"}`));
  const invite = () =>
    start(async () => {
      const r = await makeInvite(batch!.id, s!.id, lang).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok) return inviteFailed(r.problem);
      // After an await iPhone blocks window.open: go there in this tab (WhatsApp opens; Back returns here). No refresh
      // first: on Safari it cancels this hand-off.
      window.location.assign(r.whatsapp);
    });
  const copyInvite = () =>
    start(async () => {
      let problem: string | null = null;
      const ok = await copyLater(async () => {
        const r = await makeInvite(batch!.id, s!.id, lang).catch(() => ({ ok: false, problem: "failed" }) as const);
        if (r.ok) return r.text;
        problem = r.problem;
        return null;
      });
      if (!ok) return inviteFailed(problem);
      changed(tr("copied"));
    });

  const over =
    view === "edit" && row && batch ? (
      <StudentEdit
        row={row}
        batch={batch}
        locale={locale}
        discounts={data?.discounts ?? false}
        // Saved or discarded: back to the list, as before. Closed without a change: one step back, to the card.
        onClose={(done) => (done ? onClose() : setView("card"))}
      />
    ) : view === "move" && batch ? (
      <MoveSheet enrollment={enrollment} name={title} from={batch.name} phone={s?.parent_phone ?? null} adult={!!adult} onBack={() => setView("card")} onClose={onClose} />
    ) : null;
  if (over && !wide) return over;
  const Frame = wide ? Beside : BottomSheet;

  const openDiscount = () => {
    setView("edit");
    if (data?.discountsNew !== false) void openTool("discounts").catch(() => {});
  };
  const here = data?.marks.filter((m) => m.here).length ?? 0;
  const left = row?.status === "left";
  const hello = data?.hello ?? "";
  return (
    <>
      <Frame open={wide || view === "card"} onOpenChange={(o) => !o && onClose()} title={title} id={enrollment}>
        <div className="space-y-3 pb-4" data-testid="student-card" data-ready={data ? "yes" : undefined}>
          <div className="-mt-3 text-body text-ink-2">
            {batch && (
              <p className="break-words">
                {[batch.name, s && (adult ? tr("adults") : tr("ages", { band: s.age_band.replace("-", "–") })), data?.daysOnly && tr("daysOnly", { days: data.daysOnly })].filter(Boolean).join(" · ")}
              </p>
            )}
            {data && row && (
              <p className="flex flex-wrap items-center gap-x-2">
                <span data-testid="card-since">{left && data.left ? tr("leftOn", { date: data.left }) : `${tr("joinedLabel")}: ${data.joined}`}</span>
                {row.status === "trial" && <span className={cn(tag, "bg-brand-tint text-brand")} data-testid="card-trial">{tr("status.trial")}</span>}
              </p>
            )}
          </div>
          {s?.consent_state === "host_only" && s.parent_not_them_at && (
            <p className="rounded-card bg-wait px-4 py-3 text-body font-semibold text-ink" data-testid="card-not-them">{tr("notThem")}</p>
          )}

          {/* F4: right after "Paid" the stamp stands here with the one Undo and the note. */}
          {pay.last && <PaidBar pay={pay} inline />}
          {main ? (
            <FeeBox item={main} pay={pay} pause={data?.pause ?? null} onDiscount={data?.discounts && !left ? openDiscount : undefined} discountNew={data?.discountsNew} />
          ) : row?.status === "trial" ? (
            <div className={cn(box, "space-y-3")}>
              <p className="text-body text-ink-2">{t("trialFee")}</p>
              <button type="button" disabled={pending} onClick={() => setStatus("active", t("active", { name: title }))} className="pressable min-h-13 w-full rounded-card bg-brand-tint px-4 text-body font-bold text-lead-ink" data-testid="make-active">
                {t("makeActive")}
              </button>
            </div>
          ) : data ? (
            <p className={cn(box, "text-body text-ink-2")} data-testid="card-no-fee">{t("nothing")}</p>
          ) : (
            !failed && <Waiting className="h-36" />
          )}
          {/* The moment of need (R4b): two children of one parent. Turned on, it opens right here. */}
          {data?.sibling && !left && <ToolOffer tool="discounts" from="card" title={te("ask.discounts.title", data.sibling)} body={te("ask.discounts.body")} onOn={() => void load().then(openDiscount)} />}
          {data && data.others.length > 0 && (
            <div className={box} data-testid="card-others">
              <p className="text-body-strong text-ink">{t("others")}</p>
              <ul className="lines">
                {data.others.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2" data-testid="card-other" data-status={i.state} data-period={i.period}>
                    <span className="min-w-0 flex-[1_1_7.5rem]">
                      <span className="block text-body text-ink">{i.month}</span>
                      <span className="block text-small text-ink-2">{i.money}</span>
                    </span>
                    {i.state === "paid" || i.state === "waived" ? (
                      <button type="button" disabled={pay.chosen !== null} onClick={() => pay.back(i, i.how ?? "waived")} className={quiet} data-testid="pay-back">{tf("undo")}</button>
                    ) : (
                      <PayButtons item={{ ...i, name: `${title}, ${i.month}` }} pay={pay} className="min-w-37 flex-none" />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {failed && !data && (
            <div className={cn(box, "space-y-2")} role="alert">
              <p className="text-body text-ink">{t("failed")}</p>
              <button type="button" onClick={() => void load()} className={quiet} data-testid="card-again">{t("again")}</button>
            </div>
          )}

          {row && !left && (data ? (
            <div className={box} data-testid="card-month">
              <p className="text-body-strong text-ink">{data.marks.length ? t("month", { p: here, n: data.marks.length }) : t("noneMarked")}</p>
              {row.makeups_month > 0 && <p className="text-small text-ink-2" data-testid="makeups-month">{tr("makeupsMonth", { n: row.makeups_month })}</p>}
              {data.marks.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {data.marks.map((m, i) => (
                    <li key={i} title={m.label} className={cn("grid size-7 place-items-center rounded-pill", m.here ? "bg-success-tint text-success-ink" : "bg-chip-neutral text-ink-2")} data-testid={m.here ? "mark-here" : "mark-away"}>
                      {m.here ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" strokeWidth={3} aria-hidden />}
                      <span className="sr-only">{m.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            !failed && <Waiting className="h-24" />
          ))}

          {s && batch && (
            <div className={cn(box, "space-y-3")} data-testid="card-parent">
              <p className="break-words text-body text-ink">
                {!adult && <span className="block">{s.parent_name ? tf("parentOf", { name: s.parent_name }) : tr("nameMissing")}</span>}
                <span className={cn("tabular-nums", adult ? "font-semibold" : "text-ink-2")}>{showPhone(s.parent_phone)}</span>
              </p>
              {s.consent_state === "parent_confirmed" ? (
                <>
                  {!adult && <p className="text-small text-success-ink" data-testid="confirmed-note">{tr("confirmedNote")}</p>}
                  <a
                    href={whatsappMessaging.whatsappLink(hello, s.parent_phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pressable flex min-h-13 items-center justify-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-4 text-center text-body font-bold text-ink"
                    data-testid="card-wa"
                  >
                    <MessageCircle className="size-5 shrink-0" aria-hidden />
                    {adult ? t("waName", { name: title }) : t("waParent")}
                  </a>
                </>
              ) : (
                <>
                  <p className="text-small text-ink-2">
                    {!adult && <b className="block text-ink">{tr("inviteTitle")}</b>}
                    {row?.invite && <b className="block text-ink-2" data-testid="invite-state">{tr(`inviteState.${row.invite}`)}</b>}
                    {tr("inviteBody")}
                  </p>
                  <Segmented label={tr("inviteLang")} value={lang} onChange={setLang} options={[{ value: "en", label: tr("langEn"), lang: "en" }, { value: "hi", label: tr("langHi"), lang: "hi" }]} />
                  <div className="flex gap-2">
                    <button type="button" disabled={pending} onClick={invite} className="pressable inline-flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-card bg-whatsapp px-4 text-center text-body font-bold text-white" data-testid="invite">
                      <Send className="size-5 shrink-0" aria-hidden />
                      {t("join")}
                    </button>
                    <CopyIcon label={tr("copyLink")} disabled={pending} onClick={copyInvite} testId="copy-invite" />
                  </div>
                  {row?.invite === "ok" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => start(async () => ((await revokeInvite(batch.id, s.id).catch(() => null))?.ok ? changed(tr("linkStopped")) : void notify(tr("failed"))))}
                      className={quiet}
                      data-testid="stop-link"
                    >
                      {tr("stopLink")}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {row && batch && (
            <ul className="row-group px-4" data-testid="card-actions">
              <Act icon={<Pencil />} title={t("edit")} note={t("editNote")} onPointerDown={StudentEdit.warm} onClick={() => setView("edit")} disabled={!data} testId="card-edit" />
              {data?.canMove && <Act icon={<Repeat />} title={t("move")} onPointerDown={MoveSheet.warm} onClick={() => setView("move")} testId="card-move" />}
              {left ? (
                <Act icon={<UserPlus />} title={t("backIn")} onClick={() => setStatus("active", t("isBack", { name: title }))} disabled={pending} testId="card-back-in" />
              ) : (
                <Act icon={<LogOut />} title={t("leave")} onClick={() => setStatus("left", t("left", { name: title }))} disabled={pending} testId="card-left" />
              )}
              <Act icon={<Trash2 />} title={tr("remove")} note={left ? t("removeLeftNote") : t("removeNote")} onClick={() => setView("remove")} testId="remove-student" danger />
            </ul>
          )}
        </div>
      </Frame>
      {over}
      {view === "remove" && s && batch && (
        <ConfirmSheet
          open
          onOpenChange={(o) => !o && setView("card")}
          title={tr("removeTitle", { name: title })}
          body={tr("removeBody")}
          confirm={tr("removeYes")}
          cancel={tr("cancel")}
          danger
          pending={pending}
          onConfirm={() =>
            start(async () => {
              const r = await deleteStudent(batch.id, s.id).catch(() => ({ ok: false }));
              if (!r.ok) return void notify(tr("failed"));
              void notify(tr("removed"));
              router.refresh();
              onClose();
            })
          }
        />
      )}
    </>
  );
}

const Waiting = ({ className }: { className: string }) => <div aria-hidden className={cn("rounded-card bg-chip-neutral", className)} data-testid="card-waiting" />;

function Act({ icon, title, note, danger = false, testId, ...rest }: { icon: ReactNode; title: string; note?: string; danger?: boolean; testId: string; onPointerDown?: () => void; onClick: () => void; disabled?: boolean }) {
  return (
    <li>
      <button type="button" className={cn("pressable flex min-h-14 w-full items-center gap-3 py-2.5 text-left [&>svg:first-child]:size-5.5 [&>svg:first-child]:shrink-0", danger ? "text-danger" : "text-ink [&>svg:first-child]:text-brand")} data-testid={testId} {...rest}>
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body-strong">{title}</span>
          {note && <span className="block break-words text-small text-ink-2">{note}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </button>
    </li>
  );
}

/** One month's fee: how much and why, whether it is paid, and everything she can do about it. */
function FeeBox({ item, pay, pause, onDiscount, discountNew }: { item: PayItem; pay: Pay; pause: StudentCardData["pause"]; onDiscount?: () => void; discountNew?: boolean }) {
  const t = useTranslations("card");
  const tr = useTranslations("roster");
  const tf = useTranslations("fees");
  const tz = useTranslations("feePause");
  const te = useTranslations("extraTools");
  const settled = item.state === "paid" || item.state === "waived";
  // A free batch, or a discount of the whole fee: nothing to mark.
  const free = item.state === "waived" && item.amount === 0;
  return (
    <div className={cn(box, "space-y-3")} data-testid="card-fee" data-status={item.state} data-period={item.period}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-[1_1_7.5rem]">
          <p className="text-small text-ink-2">{t("fee", { month: item.month ?? "" })}</p>
          <p className="num-value text-h1 text-ink">{free ? tr("free") : item.money}</p>
          {item.why && <p className="break-words text-small text-ink-2" data-testid="card-why">{item.why}</p>}
        </div>
        {settled ? (
          !free && (
            <span className={cn(tag, "tick-in", item.state === "paid" ? "bg-success-tint text-success-ink" : "bg-chip-neutral text-ink-2")} data-testid="card-state">
              {item.state === "paid" && <Check className="size-4" strokeWidth={3} aria-hidden />}
              {item.how ? tf(`paidBy.${item.how}`) : tf("group.waived")}
            </span>
          )
        ) : (
          <PayButtons item={item} pay={pay} yes={item.state === "said"} className="min-w-37 flex-none" />
        )}
      </div>
      {item.state === "said" && <p className="rounded-card bg-wait px-3 py-2 text-small font-semibold text-ink" data-testid="card-said">{tf("saidNote")}</p>}
      {!settled && item.ask && <AskButtons ask={item.ask} quiet={item.state === "said"} testId="fee-remind" />}
      {/* F4 (A24): paid, so she can tell the parent; also later. Undo takes it away. Right after "Paid" it stands on the stamp. */}
      {item.state === "paid" && item.how && item.note && pay.last?.p.id !== item.id && <PayNote note={item.note} how={item.how} testId="card-note" />}
      <div className="flex flex-wrap gap-x-5 empty:hidden">
        {!settled && (
          <>
            <button type="button" disabled={pay.chosen !== null} onClick={() => pay.mark(item, "other")} className={quiet} data-testid="pay-other">{tf("paidOther")}</button>
            <button type="button" disabled={pay.chosen !== null} onClick={() => pay.mark(item, "waived")} className={quiet} data-testid="pay-waive">{tf("waive")}</button>
            {pause && <a href={pause.href} className={quiet} data-testid="fee-pause">{tz(pause.change ? "change" : "link")}{pause.isNew && <NewTag>{te("new")}</NewTag>}</a>}
          </>
        )}
        {settled && !free && (
          <button type="button" disabled={pay.chosen !== null} onClick={() => pay.back(item, item.how ?? "waived")} className={quiet} data-testid="pay-back">
            <RotateCcw className="size-5 shrink-0" aria-hidden />
            {tf("undo")}
          </button>
        )}
        {onDiscount && <button type="button" onClick={onDiscount} className={quiet} data-testid="card-discount">{t("discount")}{discountNew && <NewTag>{te("new")}</NewTag>}</button>}
      </div>
    </div>
  );
}
