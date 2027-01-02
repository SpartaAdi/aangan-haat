import { withWords } from "@/i18n/words";
import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListingCard } from "@/components/aangan/ListingCard";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { hostAgreementDone } from "@/lib/host/agreement";
import { loadChecklist, loadMyPage, loadPublishBlock } from "@/lib/host/load";
import { last4, openItems, pageUrl } from "@/lib/host/rules";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { loadSetup } from "@/lib/onboarding/save";
import { SETUP_PATH } from "@/lib/onboarding/setup-path";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { PublishButton } from "./PublishButton";

export const metadata = { title: "Publish" };
export const dynamic = "force-dynamic";

const ITEM_HREF = {
  photos: "/host/photos",
  bio: "/host/bio",
  when: "/host/when",
  host_states: "/host/states",
  flat: "/profile/flat",
  mobile: "/host/mobile",
  menu: "/host/food/menu",
  fssai: "/host/food/fssai",
  declaration: "/host/food/declaration",
  items: "/host/catalog",
} as const;
const ITEM_LABEL = { photos: "photos", bio: "bio", when: "when", host_states: "states", flat: "flat", mobile: "mobile" } as const;

/**
 * Publish (S4). R4a: only for a page that was live before; a new page goes "Send for checking" → "Go live". Shows what's left (each a link), or the preview + who can reach her + one button.
 * The database re-checks everything on publish.
 */
async function PublishPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/publish");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  if (page.status === "live") redirect("/host");
  if (page.status === "draft") {
    // Old links and bookmarks land where the page stands now: in set-up, or on My page.
    const state = (await loadSetup(supabase)).find((s) => s.id === page.id);
    if (state && !state.was_live) redirect(state.sent_at ? "/host" : SETUP_PATH);
  }
  const [t, tp, td, tf, tcat, check, origin, block] = await Promise.all([
    getTranslations("publish"),
    getTranslations("page"),
    getTranslations("draft"),
    getTranslations("food"),
    getTranslations("catalog"),
    loadChecklist(supabase, page.id),
    appOrigin(),
    loadPublishBlock(supabase),
  ]);
  const blocked = page.stop_reason ? (block ?? "stopped") : block;
  const open = check ? openItems(check) : [];
  // S12b (Q3): once everything else is done, the one-time Host Agreement tick comes before the Publish button
  // (business_publish re-checks it). While items are still open she sees the list as before.
  if (page.status === "draft" && !blocked && check && open.length === 0 && !(await hostAgreementDone(supabase))) redirect("/host/agreement?next=/host/publish");
  const digits = last4(account.phone);

  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {page.status === "paused" ? (
          <p className="rounded-card bg-surface p-4 text-body text-warn-ink shadow-card">{t("paused")}</p>
        ) : blocked ? (
          <section className="rounded-card bg-surface p-4 shadow-card" data-testid="publish-blocked">
            <p className="text-body text-warn-ink">{t(blocked)}</p>
            <Link href={blocked === "leaving" ? "/profile/delete" : "/profile/help#ask"} prefetch={false} className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {blocked === "leaving" ? t("leavingLink") : tp("askAbout")}
            </Link>
          </section>
        ) : open.length > 0 || !check ? (
          <section className="rounded-card bg-surface p-4 shadow-card" data-testid="publish-open">
            <p className="text-body font-semibold text-ink">{t("notReady")}</p>
            {/* S11a: a food page also waits for the FSSAI check and the declaration (business_publish re-checks both). */}
            {page.type === "food" && <p className="mt-1 text-small text-ink-2">{tf("publishFood")}</p>}
            <ul className="mt-2 divide-y divide-line">
              {open.map((k) => (
                <li key={k}>
                  <Link href={ITEM_HREF[k]} prefetch={false} className="pressable flex min-h-12 items-center justify-between gap-2 py-2 text-body font-semibold text-brand">
                    <span className="break-words">
                      {k === "flat" ? td("flat") : k === "menu" ? tf("rowMenu") : k === "fssai" ? tf("rowFssai") : k === "declaration" ? tf("rowDecl") : k === "items" ? tcat("rowItems", { kind: page.type === "made" ? "made" : "service" }) : tp(ITEM_LABEL[k])}
                    </span>
                    <ChevronRight className="size-5 shrink-0" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <p className="text-body text-ink-2">{t("ready")}</p>
            <ListingCard
              title={page.name}
              hostName={(account.fullName ?? "").split(" ")[0] ?? ""}
              category={TYPE_TO_CARD_CATEGORY[page.type]}
              place={page.location_kind === "clubhouse" ? { kind: "clubhouse" } : { kind: "tower", code: page.tower?.code ?? "" }}
            />
            <ul className="space-y-1 text-body text-ink-2">
              <li>{digits ? t("contact", { last4: digits }) : t("contactNone")}</li>
              <li>{t("towerOnly")}</li>
              <li>{t("free")}</li>
            </ul>
            <PublishButton url={pageUrl(origin, page.page_code, page.name)} name={page.name} />
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/publish/page", PublishPage);
