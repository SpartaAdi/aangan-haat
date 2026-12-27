import { getTranslations } from "next-intl/server";
import { helpHref } from "@/components/aangan/HelpButton";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import { buttonVariants } from "@/components/ui/button";
import type { MyPage } from "@/lib/host/load";
import { pageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { LiveShare } from "./LiveShareLazy";
import { goLive } from "./live";
import { Lead, LeadNote, LeadTitle } from "./today/Lead";

const OOPS = ["paused", "stopped", "leaving"] as const;

/**
 * R4a · Everything is through: Aditya's short note, word for word (27 Dec 2026), and "Go live" right under it. Only when
 * the database says the page is ready (my_setup): page, photos and flat, for food also the FSSAI number and the six ticks.
 */
export async function ReadyNote({ page, name, named, on, oops }: { page: MyPage; name: string | null; named: boolean; on: "today" | "page"; oops?: string }) {
  const [t, tp, href] = await Promise.all([getTranslations("goLive"), getTranslations("publish"), helpHref()]);
  const why = OOPS.find((k) => k === oops);
  return (
    <section className="step-enter space-y-3 rounded-sheet border-2 border-brand bg-surface p-4 shadow-card" aria-label={t("label")} data-testid="ready-note" data-page={page.id}>
      {named && <p className="break-words text-small font-bold text-brand">{page.name}</p>}
      <p className="break-words text-body text-ink">
        {t.rich("note", {
          name: name || "none",
          write: (words) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4" data-testid="ready-write">
              {words}
            </a>
          ),
          by: (words) => <span className="mt-1 block font-semibold">{words}</span>,
        })}
      </p>
      {oops && (
        <p role="alert" className="text-body text-danger">
          {why ? tp(why) : t("failed")}
        </p>
      )}
      <form action={goLive}>
        <input type="hidden" name="page" value={page.id} />
        <input type="hidden" name="on" value={on} />
        <SubmitButton label={t("go")} busy={t("going")} className={buttonVariants({ className: "w-full" })} testId="go-live" />
      </form>
    </section>
  );
}

/** Right after the tap: she is live, and one thing to do. */
export async function LiveNow({ page }: { page: MyPage }) {
  const [t, origin] = await Promise.all([getTranslations("publish"), appOrigin()]);
  return (
    <Lead over={page.name} title={<LeadTitle>{t("doneTitle")}</LeadTitle>} role="status" data-testid="live-now">
      <LeadNote>{t("doneBody")}</LeadNote>
      <div className="pt-1.5">
        <LiveShare url={pageUrl(origin, page.page_code, page.name)} name={page.name} />
      </div>
    </Lead>
  );
}
