import { withWords } from "@/i18n/words";
import { Hourglass } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CopyShare } from "@/app/host/food/CopyShare";
import { BackLink } from "@/components/aangan/BackLink";
import { Confirm } from "@/components/aangan/Confirm";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { firstName } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { usedTool } from "@/lib/host/features";
import { loadPageOfBatch } from "@/lib/host/load";
import { loadBatch } from "@/lib/roster/load";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { bandText } from "@/lib/trials/rules";
import { hostWaitlistAct } from "@/lib/waitlist/actions";
import { loadHostWaitlist, loadWaitlistState } from "@/lib/waitlist/load";
import { isUuid, waitlistPath, type HostWait } from "@/lib/waitlist/rules";

export const metadata = { title: "Waitlist" };
export const dynamic = "force-dynamic";

const primary = "pressable inline-flex min-h-12 w-full items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white disabled:opacity-60";
type Q = { offered?: string; over?: string; live?: string; cap?: string; done?: string; e?: string };

/**
 * S13c run 2 · a class's waitlist, in the order people joined. Child's first name, age group, parent's first name,
 * date. Never the flat. The parent's number is in the data only after Offer seat (the database decides).
 */
async function HostWaitlistPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Q> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${id}/waitlist`);
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [rows, state, origin, t, tt, tc, locale, tm] = await Promise.all([
    loadHostWaitlist(supabase, id),
    loadWaitlistState(supabase, id),
    appOrigin(),
    getTranslations("hostWaitlist"),
    getTranslations("hostTrials"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    getTranslations("hostMore"),
    usedTool("waitlist"),
  ]);
  const day = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const on = (iso: string) => day.format(new Date(iso));
  const me = firstName(account.profile.full_name) || page.name;
  const message = (w: HostWait) =>
    `${w.parent ? t("hello", { parent: w.parent }) : t("helloNoName")} ${w.for_self ? t("msgSelf", { batch: batch.name }) : t("msgChild", { batch: batch.name, child: w.child ?? "" })}\n— ${me}`;
  const act = (w: HostWait, what: "offer" | "enrol", label: string, over = false) => (
    <form action={hostWaitlistAct}>
      <input type="hidden" name="batch" value={id} />
      <input type="hidden" name="id" value={w.id} />
      <input type="hidden" name="act" value={what} />
      {over && <input type="hidden" name="over" value="1" />}
      <SubmitButton label={label} className={primary} testId={`wait-${what}${over ? "-anyway" : ""}`} />
    </form>
  );
  // Off: the way to turn it on again.
  const toTools = (
    <Link href="/host/more/tools" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="wait-tools">
      {tm("toolsTitle")}
    </Link>
  );
  const error = q.e ? (q.e === "gone" ? t("gone") : q.e === "no_phone" ? t("noPhone") : tt("failed")) : null;

  return (
    <>
      <TopBar title={t("row", { n: 0 })} start={<BackLink href={`/host/batches/${id}`} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{batch.name}</h1>
          <p className="mt-1 text-body text-ink-2">{t("intro")}</p>
        </header>
        {q.done && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="wait-done">
            {q.done === "enrolled" ? tt("enrolled") : t("removed")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-body font-semibold text-danger" data-testid="wait-error">
            {error}
          </p>
        )}
        {rows.length === 0 ? (
          <section className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="wait-empty">
            <Hourglass className="mx-auto size-8 text-ink-3" aria-hidden />
            <h2 className="mt-2 font-display text-h2 text-ink">{t("empty")}</h2>
            <p className="mt-1 text-body text-ink-2">{state?.on ? t("emptyTip") : t("off")}</p>
            {!state?.on && toTools}
          </section>
        ) : (
          <ol className="space-y-2" data-testid="wait-list">
            {rows.map((w) => (
              <li key={w.id} className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="wait-row" data-offered={w.offered ? "1" : "0"}>
                <div>
                  <p className="break-words text-body-strong text-ink">{w.for_self ? tt("self") : tt("child", { child: w.child ?? "", band: bandText(w.age_band) })}</p>
                  <p className="break-words text-small text-ink-2">{w.parent ? (w.for_self ? w.parent : tt("parent", { parent: w.parent })) : tt("parentNoName")}</p>
                  <p className="text-small text-ink-3">{t("since", { date: on(w.asked) })}</p>
                </div>
                {!w.offered ? (
                  <div className="space-y-1">
                    {act(w, "offer", t("offer"))}
                    <p className="text-small text-ink-3">{t("offerNote")}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-body font-semibold text-success-ink">{t("offered", { date: on(w.offered) })}</p>
                    {w.phone && (
                      <p className="num-value text-body text-ink" data-testid="wait-phone">
                        +91 {w.phone.slice(0, 5)} {w.phone.slice(5)}
                      </p>
                    )}
                    <p className="whitespace-pre-line break-words msg-bubble px-3.5 py-3 text-body" data-testid="wait-message">
                      {message(w)}
                    </p>
                    <CopyShare text={message(w)} phone={w.phone ? `91${w.phone}` : undefined} testId="wait-share" />
                    {q.over === w.id ? (
                      <div className="space-y-2">
                        <p role="alert" className="text-body text-warn-ink" data-testid="wait-over">
                          {t("over", { live: Number(q.live) || 0, capacity: Number(q.cap) || batch.capacity })}
                        </p>
                        {act(w, "enrol", tt("enrolAnyway"), true)}
                      </div>
                    ) : (
                      act(w, "enrol", t("enrol"))
                    )}
                  </div>
                )}
                <Confirm
                  label={t("remove")}
                  question={t("removeSure")}
                  body={t("removeBody")}
                  yes={t("remove")}
                  no={t("removeNo")}
                  action={hostWaitlistAct}
                  hidden={{ batch: id, id: w.id, act: "remove" }}
                  testId="wait-remove"
                />
              </li>
            ))}
          </ol>
        )}
        {state?.on ? (
          <section className="space-y-2 pt-2" data-testid="wait-link">
            <h2 className="text-body-strong text-ink">{t("share")}</h2>
            {/* Stacked: side by side, the Hindi labels take three lines at 320 px. */}
            <div className="[&>div]:flex-col">
              <CopyShare text={t("shareText", { batch: batch.name, link: `${origin}${waitlistPath(id)}` })} testId="wait-link" />
            </div>
          </section>
        ) : (
          rows.length > 0 && (
            <div>
              <p className="text-small text-ink-3">{t("off")}</p>
              {toTools}
            </div>
          )
        )}
      </main>
    </>
  );
}

export default withWords("app/host/batches/[id]/waitlist/page", HostWaitlistPage);
