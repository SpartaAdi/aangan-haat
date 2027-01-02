import { withWords } from "@/i18n/words";
import type { ReactNode } from "react";
import { CheckCircle2, ChevronRight, Download, LifeBuoy, Plus, RotateCcw, Store, Trash2, XCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadHostPages, loadMyPage, type HostPageItem } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BackToPage } from "../BackToPage";
import { choosePage, closePage, deleteDraft, reopenPage } from "./actions";
import { CloseNote } from "./CloseNote";

export const metadata = { title: "Your pages" };
export const dynamic = "force-dynamic";

const MAX_PAGES = 3;
// India has no daylight saving: 90 × 24 h after closing is the same IST date the nightly job uses.
const DAYS_90 = 90 * 24 * 60 * 60 * 1000;
/** S7d: what may be closed — not a never-published deletable draft (that keeps Delete), not paused by Aangan. */
const canClose = (p: HostPageItem) => !p.closed_at && !p.can_delete && p.status !== "paused";
const card = "rounded-card bg-surface p-4 shadow-card";

/**
 * S6c · Your pages: one login runs up to 3 pages (Aditya, 10 Dec). Tap a page to work on it; make another; delete an
 * draft that was never published and has no students (photos don't block it, S7c). No JavaScript: every button is a form or a link
 * (S7d: except Copy on the parents' note).
 * S7d · Close this page (Aditya, 11 Dec): any other page that isn't paused by Aangan can be closed — off Aangan, batches
 * end today, invite links stop. Closed pages sit in a "Closed" group at the bottom with Open again; the nightly job deletes
 * them for good 90 days later. A closed page doesn't count toward the 3.
 */
type Params = { full?: string; deleted?: string; failed?: string; del?: string; close?: string; closed?: string; closeFailed?: string; reopenFull?: string; reopenFailed?: string; leaving?: string };
async function MyPagesScreen({ searchParams }: { searchParams: Promise<Params> }) {
  const { full, deleted, failed, del, close, closed, closeFailed, reopenFull, reopenFailed, leaving } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/pages");
  const supabase = await createSupabaseServer();
  const [all, chosen, t, tp, th, locale, stopped] = await Promise.all([
    loadHostPages(supabase),
    loadMyPage(supabase),
    getTranslations("myPages"),
    getTranslations("page"),
    getTranslations("host.type"),
    getLocale(),
    supabase.from("business").select("id").not("stop_reason", "is", null),
  ]);
  const isStopped = new Set((stopped.data ?? []).map((r) => r.id as string));
  if (all.length === 0) redirect("/onboarding/host?s=1");
  const pages = all.filter((p) => !p.closed_at);
  const closedPages = all.filter((p) => p.closed_at);
  // The page every host screen works on (loadMyPage): the chosen one, else the first.
  const current = chosen?.id;
  const status = (p: HostPageItem) => (p.status === "live" ? tp("rowLive") : p.status === "paused" ? tp("rowPaused") : tp("rowDraft"));
  const asking = pages.find((p) => p.id === del && p.can_delete);
  const closing = pages.find((p) => p.id === close && canClose(p));
  const dateFmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  // Closing today → open again until today + 90 (IST), the night the job may delete it.
  const reopenUntil = dateFmt.format(new Date(`${addDays(indiaToday(), 90)}T12:00:00+05:30`));
  const hostFirst = (account.fullName ?? "").trim().split(/\s+/)[0] ?? "";

  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <p className="mt-1 text-body text-ink-2">{t("intro", { max: MAX_PAGES })}</p>
        </header>

        {full === "1" && (
          <p className={cn(card, "text-body text-warn-ink")} role="status" data-testid="pages-full">
            {t("full", { max: MAX_PAGES })}
          </p>
        )}
        {deleted === "1" && (
          <p className="text-body font-semibold text-success-ink" role="status" data-testid="pages-deleted">
            {t("deleted")}
          </p>
        )}
        {failed === "1" && (
          <p className="text-body font-semibold text-danger" role="status">
            {t("deleteFailed")}
          </p>
        )}
        {closed === "1" && (
          <p className="text-body font-semibold text-success-ink" role="status" data-testid="pages-closed">
            {t("closed")}
          </p>
        )}
        {(closeFailed === "1" || reopenFailed === "1") && (
          <p className="text-body font-semibold text-danger" role="status">
            {t(closeFailed === "1" ? "closeFailed" : "reopenFailed")}
          </p>
        )}
        {reopenFull === "1" && (
          <p className={cn(card, "text-body text-warn-ink")} role="status" data-testid="pages-reopen-full">
            {t("reopenFull", { max: MAX_PAGES })}
          </p>
        )}

        {leaving === "1" && (
          <p className={cn(card, "text-body text-warn-ink")} role="status" data-testid="pages-leaving">
            {t("reopenLeaving")}
          </p>
        )}

        <ul className="space-y-2" data-testid="pages-list">
          {pages.map((p) => (
            <li
              key={p.id}
              // S10d: the page in use stands out (brand ring + tint); cards are a little tighter.
              className={cn(card, "space-y-1 p-0", p.id === current && "bg-brand-tint ring-2 ring-brand")}
              data-testid="pages-item"
              data-current={p.id === current ? "1" : undefined}
            >
              {p.id === current ? (
                <Link href="/host" prefetch={false} className="pressable flex min-h-14 items-start gap-3 px-4 py-3">
                  <PageLine page={p} status={status(p)} type={th(`${p.type}.title`)}>
                    <span className="mt-1 inline-flex items-center gap-1 text-small font-semibold text-success-ink">
                      <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                      {t("current")}
                    </span>
                  </PageLine>
                </Link>
              ) : (
                <form action={choosePage.bind(null, p.id, "/host")}>
                  <button type="submit" className="pressable flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left" data-testid="pages-open">
                    <PageLine page={p} status={status(p)} type={th(`${p.type}.title`)}>
                      <span className="mt-1 inline-flex items-center gap-1 text-body font-semibold text-brand">
                        {t("open")}
                        <ChevronRight className="size-5 shrink-0" aria-hidden />
                      </span>
                    </PageLine>
                  </button>
                </form>
              )}
              {p.can_delete &&
                (asking?.id === p.id ? (
                  <div className="space-y-2 border-t border-line p-4" role="group" aria-label={t("delete")}>
                    <p className="break-words text-body text-ink">{t("deleteSure", { name: p.name })}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <form action={deleteDraft.bind(null, p.id)}>
                        <button type="submit" className="pressable min-h-11 w-full rounded-card border-[1.5px] border-danger bg-surface px-3 text-body font-semibold text-danger" data-testid="pages-delete-yes">
                          {t("deleteYes")}
                        </button>
                      </form>
                      <Link href="/host/pages" prefetch={false} className="pressable inline-flex min-h-11 items-center justify-center rounded-card bg-brand px-3 text-body font-semibold text-white">
                        {t("deleteNo")}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="px-4 pb-4">
                    <Button asChild variant="dangerOutline" size="md">
                      <Link href={`/host/pages?del=${p.id}`} prefetch={false} data-testid="pages-delete">
                        <Trash2 aria-hidden />
                        {t("delete")}
                      </Link>
                    </Button>
                  </div>
                ))}
              {p.status === "paused" && !p.can_delete && (
                <Link href="/profile/help#ask" prefetch={false} className="pressable mx-4 mb-3 flex min-h-11 items-center gap-2 text-small font-semibold text-ink-2 underline underline-offset-4" data-testid="pages-paused-note">
                  <LifeBuoy className="size-4 shrink-0" aria-hidden />
                  {t("pausedNoClose")}
                </Link>
              )}
              {canClose(p) &&
                (closing?.id === p.id ? (
                  <div id="close-confirm" className="scroll-mt-20 space-y-3 border-t border-line p-4" role="group" aria-label={t("close")} data-testid="close-confirm">
                    <h2 className="break-words text-body-strong text-ink">{t("closeTitle", { name: p.name })}</h2>
                    <ul className="list-disc space-y-1 ps-5 text-body text-ink">
                      <li>{t("closeOff")}</li>
                      {p.type === "class" && p.open_batches > 0 && <li data-testid="close-counts">{t("closeBatches", { batches: p.open_batches, students: p.open_students })}</li>}
                      {p.open_students > 0 && <li>{t("closeRecords")}</li>}
                      <li>{t("closeWindow", { date: reopenUntil })}</li>
                    </ul>
                    {p.type === "class" && (
                      // The existing fees export (every class page, this month), a form POST: no prefetch can fetch it.
                      <form method="post" action="/host/fees/export">
                        <button type="submit" className="pressable inline-flex min-h-11 items-center gap-2 text-left text-body font-semibold text-brand underline underline-offset-4" data-testid="close-export">
                          <Download className="size-4 shrink-0" aria-hidden />
                          {t("closeExport")}
                        </button>
                      </form>
                    )}
                    {p.open_students > 0 && <CloseNote text={t("closeNote", { page: p.name, host: hostFirst }).replace(/\s+—\s*$/, "")} />}
                    <div className="grid grid-cols-2 gap-2">
                      <form action={closePage.bind(null, p.id)}>
                        <button type="submit" className="pressable min-h-12 w-full rounded-card border-[1.5px] border-danger bg-surface px-3 text-body font-semibold text-danger" data-testid="close-yes">
                          {t("closeYes")}
                        </button>
                      </form>
                      <Link href="/host/pages" prefetch={false} className="pressable inline-flex min-h-12 items-center justify-center rounded-card bg-brand px-3 text-body font-semibold text-white" data-testid="close-no">
                        {t("closeNo")}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="px-4 pb-4">
                    <Button asChild variant="dangerOutline" size="md">
                      <Link href={`/host/pages?close=${p.id}#close-confirm`} prefetch={false} data-testid="pages-close">
                        <XCircle aria-hidden />
                        {t("close")}
                      </Link>
                    </Button>
                  </div>
                ))}
            </li>
          ))}
        </ul>

        {pages.length < MAX_PAGES ? (
          <section className="space-y-1">
            <Button asChild variant="secondary">
              <Link href="/onboarding/host?s=1&new=1" prefetch={false} data-testid="pages-make">
                <Plus aria-hidden />
                {t("make")}
              </Link>
            </Button>
            <p className="text-small text-ink-3">{t("makeNote")}</p>
          </section>
        ) : (
          <p className="text-small text-ink-3" data-testid="pages-max">
            {t("max", { max: MAX_PAGES })}
          </p>
        )}

        {closedPages.length > 0 && (
          <section className="space-y-2" data-testid="pages-closed-group">
            <h2 className="text-body-strong text-ink-2">{t("closedGroup")}</h2>
            <ul className="space-y-2">
              {closedPages.map((p) => {
                const at = new Date(p.closed_at!);
                return (
                  <li key={p.id} className={cn(card, "space-y-2")} data-testid="pages-closed-item">
                    <span className="block break-words text-body-strong text-ink-2">{p.name}</span>
                    <span className="block break-words text-small text-ink-3">{isStopped.has(p.id) ? t("closedLineStopped", { closed: dateFmt.format(at) }) : t("closedLine", { closed: dateFmt.format(at), gone: dateFmt.format(new Date(at.getTime() + DAYS_90)) })}</span>
                    <form action={reopenPage.bind(null, p.id)}>
                      <Button type="submit" variant="secondary" size="md" data-testid="pages-reopen">
                        <RotateCcw aria-hidden />
                        {t("reopen")}
                      </Button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

/** The action ("Current" / "Open") sits under the text, not beside it: beside it, a Hindi label at Bigger
 *  text left the name a 2-character column (S7b audit). */
function PageLine({ page, status, type, children }: { page: HostPageItem; status: string; type: string; children: ReactNode }) {
  return (
    <>
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
        <Store className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body-strong text-ink">{page.name}</span>
        <span className="block break-words text-small text-ink-2">{type}</span>
        <span className={cn("block text-small font-semibold", page.status === "live" ? "text-success-ink" : page.status === "paused" ? "text-warn-ink" : "text-ink-3")}>{status}</span>
        {children}
      </span>
    </>
  );
}

export default withWords("app/host/pages/page", MyPagesScreen);
