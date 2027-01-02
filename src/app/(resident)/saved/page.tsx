import { withWords } from "@/i18n/words";
import { Bookmark } from "lucide-react";
import { getTranslations } from "next-intl/server";
import TrackOnce from "@/components/aangan/discover/TrackOnce";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { FeedList } from "@/components/aangan/discover/FeedList";
import { saveToggle } from "@/app/(resident)/discover-actions";
import { accountOrGuest } from "@/lib/auth/guard";
import { leaveIfHostView } from "@/lib/auth/mode";
import { loadMySaved, loadTowerKids } from "@/lib/discovery/load";
import { pagePath } from "@/lib/host/rules";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Saved" };

const CODE = /^[A-Za-z0-9_-]{3,40}$/;

/**
 * Saved pages (S9). A guest who tapped the heart comes back here signed in with ?add=<code>: it is saved, then the
 * marker leaves the address. A page that is paused or closed stays listed as "No longer taking students" + Remove.
 */
async function SavedPage({ searchParams }: { searchParams: Promise<{ add?: string; sv?: string }> }) {
  const { add, sv } = await searchParams;
  // S9b: the list loads at the same time as the account (one wave, as on Home). Both are the caller's own rows (RLS),
  // and a guest's or a half-signed-in person's result is thrown away below.
  const signedIn = !!supabaseConfig() && (await cookies()).getAll().some((c) => c.name.startsWith("sb-")) && !add;
  const [account, savedRows, towerKids] = await Promise.all([accountOrGuest(), signedIn ? loadMySaved() : Promise.resolve([]), loadTowerKids(signedIn)]);
  // S9b: in host view this tab isn't on the bar; a stale link lands on Today (a guest's saved heart still goes through).
  if (!add) await leaveIfHostView();
  const t = await getTranslations("saved");
  const td = await getTranslations("discover");
  if (account && add && CODE.test(add) && supabaseConfig()) {
    const s = await createSupabaseServer();
    const { data } = await s.rpc("save_add", { p_code: add });
    redirect(data === true ? "/saved?sv=1" : "/saved");
  }
  const rows = account ? savedRows : [];
  const live = rows.filter((r) => r.live);
  const gone = rows.filter((r) => !r.live);
  const kids = account ? towerKids : {};
  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/" label={t("back")} />} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {rows.length === 0 ? (
          <EmptyState icon={<Bookmark />} title={t("emptyTitle")} tips={[t("tip1"), t("tip2")]} cta={{ label: t("cta"), href: "/" }} />
        ) : (
          <>
            {live.length > 0 && <FeedList cards={live} kids={kids} saved={new Set(live.map((r) => r.id))} back="/saved" testId="saved-list" />}
            {gone.length > 0 && (
              <ul className="space-y-2" data-testid="saved-gone">
                {gone.map((r) => (
                  <li key={r.id} id={`c-${r.code}`} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
                    <div className="min-w-0">
                      <Link href={pagePath(r.code, r.name)} className="block break-words text-body font-semibold text-ink">
                        {r.name}
                      </Link>
                      <p className="text-small text-warn-ink">{td("noLonger")}</p>
                    </div>
                    <form action={saveToggle}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="code" value={r.code} />
                      <input type="hidden" name="back" value="/saved" />
                      <button type="submit" className="pressable min-h-11 shrink-0 px-2 text-small font-semibold text-brand underline underline-offset-4" data-testid="saved-remove">
                        {td("remove")}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
      {sv === "1" && <TrackOnce event="listing_saved" props={{}} drop={["sv"]} />}
    </>
  );
}


export default withWords("app/(resident)/saved/page", SavedPage);
