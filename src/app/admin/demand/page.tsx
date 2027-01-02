import { withWords } from "@/i18n/words";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { card, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import en from "@messages/en.json";
import { adminIdeaFromTerm } from "../idea-actions";
import { adminDemandDelete } from "./actions";

type Term = { term: string; n30: number; n90: number; people: number; known: boolean };
type Text = { id?: string; text: string; day: string };

const LABELS = en.discover.terms as Record<string, string>;
const dayText = (d: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * /admin/demand (S9): what residents asked for in "What are you looking for?". Terms with counts, then the texts with
 * the date only: no name, phone or flat (the database scrubbed those before storing; the person is never returned).
 * S13g2: "Draft an idea" stands only beside our 32 fixed words and sends that word. A typed text has no such button: the
 * clean-up can miss a child's name it has never seen, so those words never go anywhere else.
 */
async function DemandPage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sp = await searchParams;
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { data } = await (await createSupabaseServer()).rpc("admin_demand");
  const d = (data ?? { terms: [], texts: [] }) as { terms: Term[]; texts: Text[] };
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 text-ink">{t("demand.title")}</h1>
        <p className="mt-1 max-w-2xl text-body text-ink-2">{t("demand.intro")}</p>
      </header>
      {sp.ok === "deleted" && (
        <p role="status" className="text-body font-semibold text-success" data-testid="demand-deleted">
          {t("demand.deleted")}
        </p>
      )}
      {sp.e && (
        <p role="alert" className="text-body font-semibold text-danger" data-testid="demand-failed">
          {sp.e === "reason" ? t("demand.needReason") : sp.e === "draft" ? ts("demand.draftFailed") : t("demand.failed")}
        </p>
      )}
      {d.terms.length === 0 && d.texts.length === 0 ? (
        <p className="text-body text-ink-2" data-testid="demand-none">{t("demand.none")}</p>
      ) : (
        <>
          <section className={`${card} overflow-x-auto`}>
            <h2 className="px-3 pt-3 font-display text-h2 text-ink">{t("demand.termsTitle")}</h2>
            <table className="w-full" data-testid="demand-terms">
              <thead>
                <tr>
                  <th className={th}>{t("demand.term")}</th>
                  <th className={th}>{t("demand.n30")}</th>
                  <th className={th}>{t("demand.n90")}</th>
                  <th className={th}>{t("demand.people")}</th>
                  <th className={th}>{t("demand.public")}</th>
                  <th className={th}>{ts("demand.idea")}</th>
                </tr>
              </thead>
              <tbody>
                {d.terms.map((r) => (
                  <tr key={r.term} className="border-t border-line">
                    <td className={td}><span className="block min-w-32 [overflow-wrap:anywhere]">{r.known ? (LABELS[r.term] ?? r.term) : r.term}</span></td>
                    <td className={td}>{r.n30}</td>
                    <td className={td}>{r.n90}</td>
                    <td className={td}>{r.people}</td>
                    <td className={td}>{r.known && r.people >= 2 ? t("demand.yes") : t("demand.no")}</td>
                    <td className={td}>
                      {r.known && (
                        <form action={adminIdeaFromTerm}>
                          <input type="hidden" name="term" value={r.term} />
                          <button type="submit" className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line px-3 text-small font-semibold whitespace-nowrap text-ink" data-testid={`demand-draft-${r.term}`}>
                            {ts("demand.draft")}
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className={`${card} overflow-x-auto`}>
            <h2 className="px-3 pt-3 font-display text-h2 text-ink">{t("demand.textsTitle")}</h2>
            <table className="w-full" data-testid="demand-texts">
              <thead>
                <tr>
                  <th className={th}>{t("demand.day")}</th>
                  <th className={th}>{t("demand.text")}</th>
                </tr>
              </thead>
              <tbody>
                {d.texts.map((r, i) => (
                  <tr key={r.id ?? i} className="border-t border-line">
                    <td className={`${td} whitespace-nowrap`}>{dayText(r.day)}</td>
                    <td className={td}>
                      <span className="block min-w-32 [overflow-wrap:anywhere]">{r.text}</span>
                      {r.id && (
                        // S10c: delete (not hide), with a required reason code (Aditya, Q5).
                        <form action={adminDemandDelete} className="mt-2 flex flex-wrap items-center gap-2" data-testid="demand-delete-form">
                          <input type="hidden" name="id" value={r.id} />
                          <label className="sr-only" htmlFor={`reason-${r.id}`}>
                            {t("demand.reason")}
                          </label>
                          <select id={`reason-${r.id}`} name="reason" required defaultValue="" className="min-h-11 w-full min-w-0 max-w-64 rounded-chip border border-line bg-surface px-2 text-body" data-testid="demand-reason">
                            <option value="" disabled>
                              {t("demand.reasonPick")}
                            </option>
                            <option value="child_name">{t("demand.reasons.child_name")}</option>
                            <option value="flat_phone">{t("demand.reasons.flat_phone")}</option>
                            <option value="other">{t("demand.reasons.other")}</option>
                          </select>
                          <button type="submit" className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-danger px-3 text-body font-semibold text-danger" data-testid="demand-delete">
                            {t("demand.delete")}
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

export default withWords("app/admin/demand/page", DemandPage);
