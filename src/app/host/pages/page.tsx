import type { ReactNode } from "react";
import { CheckCircle2, ChevronRight, Plus, Store, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HostNav } from "@/components/aangan/HostNav";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadHostPages, loadMyPage, type HostPageItem } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BackToPage } from "../BackToPage";
import { choosePage, deleteDraft } from "./actions";

export const metadata = { title: "Your pages" };
export const dynamic = "force-dynamic";

const MAX_PAGES = 3;
const card = "rounded-card bg-surface p-4 shadow-card";

/**
 * S6c · Your pages: one login runs up to 3 pages (Aditya, 10 Dec). Tap a page to work on it; make another; delete an
 * draft that was never published and has no students (photos don't block it, S7c). No JavaScript: every button is a form or a link.
 */
export default async function MyPagesScreen({ searchParams }: { searchParams: Promise<{ full?: string; deleted?: string; failed?: string; del?: string }> }) {
  const { full, deleted, failed, del } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/pages");
  const supabase = await createSupabaseServer();
  const [pages, chosen, t, tp, th] = await Promise.all([
    loadHostPages(supabase),
    loadMyPage(supabase),
    getTranslations("myPages"),
    getTranslations("page"),
    getTranslations("host.type"),
  ]);
  if (pages.length === 0) redirect("/onboarding/host?s=1");
  // The page every host screen works on (loadMyPage): the chosen one, else the first.
  const current = chosen?.id;
  const status = (p: HostPageItem) => (p.status === "live" ? tp("rowLive") : p.status === "paused" ? tp("rowPaused") : tp("rowDraft"));
  const asking = pages.find((p) => p.id === del && p.can_delete);

  return (
    <>
      <TopBar title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <header>
          <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
          <p className="mt-1 text-body text-ink-2">{t("intro", { max: MAX_PAGES })}</p>
        </header>

        {full === "1" && (
          <p className={cn(card, "text-body text-warn")} role="status" data-testid="pages-full">
            {t("full", { max: MAX_PAGES })}
          </p>
        )}
        {deleted === "1" && (
          <p className="text-body font-semibold text-success" role="status" data-testid="pages-deleted">
            {t("deleted")}
          </p>
        )}
        {failed === "1" && (
          <p className="text-body font-semibold text-danger" role="status">
            {t("deleteFailed")}
          </p>
        )}

        <ul className="space-y-2" data-testid="pages-list">
          {pages.map((p) => (
            <li key={p.id} className={cn(card, "space-y-2 p-0")} data-testid="pages-item" data-current={p.id === current ? "1" : undefined}>
              {p.id === current ? (
                <Link href="/host" prefetch={false} className="pressable flex min-h-16 items-start gap-3 p-4">
                  <PageLine page={p} status={status(p)} type={th(`${p.type}.title`)}>
                    <span className="mt-1 inline-flex items-center gap-1 text-small font-semibold text-success">
                      <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                      {t("current")}
                    </span>
                  </PageLine>
                </Link>
              ) : (
                <form action={choosePage.bind(null, p.id, "/host")}>
                  <button type="submit" className="pressable flex min-h-16 w-full items-start gap-3 p-4 text-left" data-testid="pages-open">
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
      </main>
      {pages.some((p) => p.type === "class") && <HostNav />}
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
        <span className={cn("block text-small font-semibold", page.status === "live" ? "text-success" : page.status === "paused" ? "text-warn" : "text-ink-3")}>{status}</span>
        {children}
      </span>
    </>
  );
}
