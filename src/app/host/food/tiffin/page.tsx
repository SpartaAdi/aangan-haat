import { withWords } from "@/i18n/words";
import { SafeForm } from "@/components/aangan/KeepForm";
import { DateField } from "@/components/aangan/DateField";
import { Check, Soup } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadTiffinRoster, type TiffinPlan } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees, SUB_AHEAD_DAYS } from "@/lib/food/rules";
import { appOrigin } from "@/lib/site";
import { cn } from "@/lib/utils";
import { contentProblem } from "@/lib/host/content";
import { usedTool } from "@/lib/host/features";
import { CopyShare } from "../CopyShare";
import { addSellerNotice, cancelSellerNotice, endSubscriber, makeInvite, savePlan, saveSubscriber } from "../tiffin-actions";
import { Back, Problem, card, input, label } from "../ui";
import { NoticeFields } from "./NoticeFields";

export const metadata = { title: "Tiffin list" };
export const dynamic = "force-dynamic";

const ERRORS = ["plan", "sub", "dates", "start", "save", "linked"] as const;
type Err = (typeof ERRORS)[number];
const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
type Day = (typeof DAYS)[number];
const small = "pressable inline-flex min-h-11 items-center rounded-card border-[1.5px] border-line bg-surface px-3 text-body font-semibold text-ink";

/**
 * S11a Part F · Tiffin roster (Q6: on Your page). Plans (meals a day, days, monthly price) · subscribers (first name +
 * tower; flat optional and only here) · an invite link per subscriber (works once, 30 days) · skips / pauses, from the
 * subscriber's phone or added here. Counts go to the prep list; dues to Payments. Forms only, no client JS.
 */
async function TiffinPage({ searchParams }: { searchParams: Promise<{ e?: string; n?: string; ok?: string; invite?: string; sub?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/tiffin");
  const [t, tx, locale, roster, sp, origin] = await Promise.all([getTranslations("food"), getTranslations("content"), getLocale() as Promise<Locale>, loadTiffinRoster(supabase, page.id), searchParams, appOrigin(), usedTool("tiffin_list")]);
  const bad = sp.e === "content" ? contentProblem("food", sp.n?.slice(0, 40)) : null;
  const err = sp.e === "content" ? "plan" : ERRORS.includes(sp.e as Err) ? (sp.e as Err) : null;
  const today = indiaToday();
  const planOf = new Map(roster.plans.map((p) => [p.id, p]));
  const dayList = (p: TiffinPlan) => (p.days.length === 7 ? DAYS.map((d) => t(`day.${d}`)).join(" ") : p.days.map((d) => t(`day.${d as Day}`)).join(", "));
  const invited = sp.invite && /^[A-Za-z0-9_-]{32}$/.test(sp.invite) ? roster.subs.find((s) => s.id === sp.sub) : undefined;

  return (
    <>
      <TopBar main title={t("tiffinTitle")} start={<Back href="/host/food/orders" />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("tiffinIntro")}</p>
        {sp.ok === "1" && !invited && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="tiffin-ok">
            {t("tiffinSaved")}
          </p>
        )}
        <Problem text={bad ? tx(bad.kind, { word: bad.word }) : err ? t(`tiffinErr.${err}`) : null} />

        {invited && (
          <section className={cn(card, "space-y-2 border-[1.5px] border-brand/40")} data-testid="invite-ready">
            <p className="text-body font-semibold text-ink">{t("inviteReady", { name: invited.name })}</p>
            <CopyShare text={t("inviteText", { name: invited.name, kitchen: page.name, url: `${origin}/tiffin/${sp.invite}` })} testId="invite-share" />
          </section>
        )}

        {/* Plans */}
        <section className="space-y-2" aria-labelledby="plans">
          <h2 id="plans" className="font-display text-h2 text-ink">
            {t("planTitle")}
          </h2>
          {roster.plans.map((p) => (
            <p key={p.id} className={cn(card, "text-body text-ink")} data-testid="tiffin-plan">
              <span className="block text-body-strong">{p.name}</span>
              <span className="block text-small text-ink-2">{t("planLine", { meals: p.meals, days: dayList(p), price: rupees(p.price) })}</span>
            </p>
          ))}
          <details className={card} open={roster.plans.length === 0}>
            <summary className="pressable flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand">{t("planAdd")}</summary>
            <SafeForm action={savePlan} failed={t("tiffinErr.save")} className="mt-3 space-y-3" data-testid="plan-form">
              <input type="hidden" name="page" value={page.id} />
              <label className="block space-y-1">
                <span className={label}>{t("planName")}</span>
                <input name="name" required maxLength={40} className={input} data-testid="plan-name" />
              </label>
              <label className="block space-y-1">
                <span className={label}>{t("planMeals")}</span>
                <select name="meals" defaultValue="1" className={input} data-testid="plan-meals">
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="space-y-1">
                <legend className={label}>{t("planDays")}</legend>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((d) => (
                    // V2b (Q3): Chip look on the same native checkbox (tests, screen readers and the form post see one box).
                    <label key={d} className="pressable inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 text-body font-medium text-ink-2 has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                      <span className="relative grid size-5 shrink-0 place-items-center">
                        <input type="checkbox" name="day" value={d} defaultChecked={d <= 6} className="absolute inset-0 m-0 size-5 cursor-pointer appearance-none rounded-pill border-[1.5px] border-field bg-surface checked:border-brand checked:bg-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none" data-testid={`plan-day-${d}`} />
                        <Check className="chip-check pointer-events-none relative size-3.5 text-white" strokeWidth={3} aria-hidden />
                      </span>
                      {t(`day.${d}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block space-y-1">
                <span className={label}>{t("planPrice")}</span>
                <input name="price" type="number" inputMode="numeric" min={1} max={100000} required className={input} data-testid="plan-price" />
              </label>
              <Button type="submit" className="w-full" data-testid="plan-save">
                {t("planSave")}
              </Button>
            </SafeForm>
          </details>
        </section>

        {/* Subscribers */}
        <section className="space-y-2" aria-labelledby="subs">
          <h2 id="subs" className="font-display text-h2 text-ink">
            {t("subsTitle")}
          </h2>
          {roster.subs.length === 0 && <p className="text-body text-ink-2">{t("subsEmpty")}</p>}
          <ul className="space-y-2">
            {roster.subs.map((s) => {
              const over = !!s.ends_on && s.ends_on < today;
              return (
                <li key={s.id} className={cn(card, "space-y-2", over && "opacity-70")} data-testid="tiffin-sub" data-linked={s.linked ? "1" : "0"}>
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="min-w-0 break-words text-body-strong text-ink">
                      {s.name} · {s.tower}
                      {s.flat ? `-${s.flat}` : ""}
                    </span>
                    <span className="text-small font-semibold text-ink-2">{s.linked ? t("subLinked") : s.invited ? t("subInvited") : ""}</span>
                  </p>
                  <p className="text-small text-ink-2">
                    {planOf.get(s.plan)?.name ?? ""}
                    {s.ends_on ? ` · ${t("subEnds", { date: dayMonth(s.ends_on, locale) })}` : ""}
                  </p>
                  <div className="flex flex-wrap items-end gap-2">
                    {!s.linked && !over && (
                      <form action={makeInvite}>
                        <input type="hidden" name="sub" value={s.id} />
                        <button type="submit" className={small} data-testid="sub-invite">
                          {t("inviteBtn")}
                        </button>
                      </form>
                    )}
                    <form action={endSubscriber} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="page" value={page.id} />
                      <input type="hidden" name="sub" value={s.id} />
                      <DateField name="ends_on" label={t("subEndLabel")} labelClassName="block text-small font-semibold text-ink-2" defaultValue={s.ends_on ?? ""} min={s.start_on} className="min-w-44 flex-1" data-testid="sub-ends" />
                      <button type="submit" className={small} data-testid="sub-end-save">
                        {t("subEndSave")}
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
          {roster.plans.length === 0 ? (
            <p className="text-body text-ink-2">{t("subNoPlan")}</p>
          ) : (
            <details className={card} open={roster.subs.length === 0}>
              <summary className="pressable flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand">{t("subAdd")}</summary>
              <SafeForm action={saveSubscriber} failed={t("tiffinErr.save")} className="mt-3 space-y-3" data-testid="sub-form">
                <input type="hidden" name="page" value={page.id} />
                <label className="block space-y-1">
                  <span className={label}>{t("subPlan")}</span>
                  <select name="plan" className={input} data-testid="sub-plan">
                    {roster.plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className={label}>{t("subFirst")}</span>
                  <input name="first" required maxLength={30} autoComplete="off" className={input} data-testid="sub-first" />
                </label>
                <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                  <label className="block space-y-1">
                    <span className={label}>{t("subTower")}</span>
                    <input name="tower" required maxLength={3} autoCapitalize="characters" className={input} data-testid="sub-tower" />
                  </label>
                  <label className="block space-y-1">
                    <span className={label}>{t("subFlat")}</span>
                    <input name="flat" inputMode="numeric" maxLength={4} pattern="[0-9]{2,4}" className={input} data-testid="sub-flat" />
                  </label>
                </div>
                {/* G.5: from today, at most 60 days ahead (tiffin-actions.ts checks it too). */}
                <DateField name="start_on" label={t("subStart")} labelClassName={label} required defaultValue={today} min={today} max={addDays(today, SUB_AHEAD_DAYS)} data-testid="sub-start" />
                <Button type="submit" className="w-full" data-testid="sub-save">
                  {t("subSave")}
                </Button>
              </SafeForm>
            </details>
          )}
        </section>

        {/* Skips and pauses */}
        {roster.subs.length > 0 && (
          <section className="space-y-2" aria-labelledby="notices">
            <h2 id="notices" className="font-display text-h2 text-ink">
              {t("noticesTitle")}
            </h2>
            {roster.notices.length > 0 && (
              <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card" data-testid="notice-list">
                {roster.notices.map((n) => {
                  const who = roster.subs.find((s) => s.id === n.sub)?.name ?? "";
                  return (
                    <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid="tiffin-notice" data-kind={n.kind}>
                      <span className="min-w-0 break-words text-body text-ink">
                        <span className="font-semibold">{who}</span> ·{" "}
                        {n.kind === "skip" ? t("noticeSkip", { date: dayMonth(n.from, locale) }) : t("noticePause", { from: dayMonth(n.from, locale), to: dayMonth(n.to, locale) })}
                        {n.by_seller && <span className="block text-small text-ink-3">{t("noticeByYou")}</span>}
                      </span>
                      <form action={cancelSellerNotice}>
                        <input type="hidden" name="notice" value={n.id} />
                        <button type="submit" className={small} data-testid="notice-cancel">
                          {t("noticeCancel")}
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}
            <details className={card}>
              <summary className="pressable flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand">
                <Soup className="mr-2 size-5" aria-hidden />
                {t("noticeAdd")}
              </summary>
              <NoticeFields action={addSellerNotice} subs={roster.subs.filter((s) => !s.ends_on || s.ends_on >= today).map((s) => ({ id: s.id, name: `${s.name} · ${s.tower}` }))} today={today} t={t} submit={t("noticeSave")} />
            </details>
          </section>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/food/tiffin/page", TiffinPage);
