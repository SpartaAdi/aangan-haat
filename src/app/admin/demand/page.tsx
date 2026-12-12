import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { card, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import en from "@messages/en.json";

type Term = { term: string; n30: number; n90: number; people: number; known: boolean };
type Text = { text: string; day: string };

const LABELS = en.discover.terms as Record<string, string>;
const dayText = (d: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * /admin/demand (S9): what residents asked for in "What are you looking for?". Terms with counts, then the texts with
 * the date only: no name, phone or flat (the database scrubbed those before storing; the person is never returned).
 */
export default async function DemandPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { data } = await (await createSupabaseServer()).rpc("admin_demand");
  const d = (data ?? { terms: [], texts: [] }) as { terms: Term[]; texts: Text[] };
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 text-ink">{t("demand.title")}</h1>
        <p className="mt-1 max-w-2xl text-body text-ink-2">{t("demand.intro")}</p>
      </header>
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
                </tr>
              </thead>
              <tbody>
                {d.terms.map((r) => (
                  <tr key={r.term} className="border-t border-line">
                    <td className={`${td} break-words`}>{r.known ? (LABELS[r.term] ?? r.term) : r.term}</td>
                    <td className={td}>{r.n30}</td>
                    <td className={td}>{r.n90}</td>
                    <td className={td}>{r.people}</td>
                    <td className={td}>{r.known && r.people >= 2 ? t("demand.yes") : t("demand.no")}</td>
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
                  <tr key={i} className="border-t border-line">
                    <td className={`${td} whitespace-nowrap`}>{dayText(r.day)}</td>
                    <td className={`${td} break-words`}>{r.text}</td>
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
