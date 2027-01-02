import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { CopyShare } from "@/app/host/food/CopyShare";
import { dayDate } from "@/lib/attendance/format";
import { accountOrGuest } from "@/lib/auth/guard";
import { saveResults } from "@/lib/events/actions";
import { loadHostEvent } from "@/lib/events/load";
import { certificatePath, eventPath, RESULTS, type Goer } from "@/lib/events/rules";
import { appOrigin } from "@/lib/site";
import { isUuid } from "@/lib/waitlist/rules";
import { ResultsForm } from "./ResultsForm";

export const metadata = { title: "Results" };
export const dynamic = "force-dynamic";

/**
 * S13d2 · her competition, once it has started: who took part and who came 1st, 2nd or 3rd. Each child by first name,
 * with the parent's first name and tower. Never a flat, an age or a ranking; no export of this list. After Save, one
 * ready message per family with the certificate's link, never the place. She sends it; Aangan sends nothing.
 */
async function ResultsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; e?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/events");
  const e = isUuid(id) ? await loadHostEvent(id) : null;
  if (!e) redirect("/host/events");
  if (!e.competition || !e.started || e.status !== "on" || e.people === null) redirect(`/host/events/${id}`);
  const [t, te, tl, tr, tc, locale, origin] = await Promise.all([
    getTranslations("events"),
    getTranslations("event"),
    getTranslations("listing"),
    getTranslations("roster"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    appOrigin(),
  ]);
  const who = (g: Goer) => [g.name ?? tr("nameMissing"), g.tower && tl("tower", { code: g.tower })].filter(Boolean).join(" · ");
  const rows = e.going.flatMap((g) => (g.entries ?? []).map((x) => ({ id: x.id, child: x.child, who: who(g), result: x.result ?? "", label: t("res.label", { child: x.child }) })));
  const ready = e.going
    .map((g) => ({ g, done: (g.entries ?? []).filter((x) => x.result) }))
    .filter((f) => f.done.length > 0 && f.g.phone)
    .map(({ g, done }) => ({ key: done[0]!.id, who: who(g), phone: g.phone!, text: done.map((x) => t("res.ready", { child: x.child, event: e.name, link: `${origin}${certificatePath(x.id)}` })).join("\n") }));
  const missing = e.going.map((g) => ({ g, n: g.children - (g.entries?.length ?? 0) })).filter((f) => f.n > 0);
  const missingN = missing.reduce((n, f) => n + f.n, 0);
  const until = e.enter_until ? dayDate(e.enter_until, locale) : "";
  const askText = t("res.askText", { event: e.name, date: until, url: `${origin}${eventPath(e.id)}` });
  const card = "rounded-card bg-surface px-4 shadow-card";
  return (
    <>
      <TopBar title={t("res.title")} start={<BackLink href={`/host/events/${id}`} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12" data-testid="results">
        <header className="space-y-1">
          <h1 className="break-words font-display text-h1 text-ink">{e.name}</h1>
          <p className="break-words text-body text-ink-2">{rows.length > 0 ? t("res.intro") : t("res.none")}</p>
          <p className="text-small text-ink-2">{t("res.private")}</p>
        </header>
        {(q.done === "1" || q.done === "changed") && (
          <p role="status" className="break-words rounded-card bg-brand-tint p-4 text-body font-semibold text-ink" data-testid="results-said">{t(q.done === "1" ? "res.saved" : "res.changed")}</p>
        )}
        {q.e === "failed" && <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="results-failed">{t("problem.failed")}</p>}
        {rows.length > 0 && (
          <ResultsForm
            // A new list or new saved results: the pickers start again from what is saved.
            key={rows.map((r) => `${r.id}${r.result}`).join()}
            event={id}
            rows={rows}
            choices={[{ value: "", text: t("res.empty") }, ...RESULTS.map((r) => ({ value: r as string, text: te(`entry.result.${r}`) }))]}
            labels={{ everyone: t("res.everyone"), note: t("res.everyoneNote"), save: t("res.save"), saving: te("saving") }}
            action={saveResults}
          />
        )}
        {ready.length > 0 && (
          <section className="space-y-2" data-testid="results-tell">
            <h2 className="font-display text-h2 text-ink">{t("res.tell")}</h2>
            <p className="break-words text-small text-ink-2">{t("res.tellNote")}</p>
            <ul className={`${card} divide-y divide-line`}>
              {ready.map((f) => (
                <li key={f.key} className="space-y-2 py-3" data-testid="tell-family">
                  <p className="break-words text-body font-semibold text-ink">{f.who}</p>
                  <CopyShare text={f.text} phone={f.phone} testId="tell" />
                </li>
              ))}
            </ul>
          </section>
        )}
        {missingN > 0 && (
          <section className="space-y-2" data-testid="results-missing">
            <h2 className="break-words font-display text-h2 text-ink">{t("res.missing", { n: missingN })}</h2>
            {e.can_enter ? (
              <>
                <p className="break-words text-body text-ink-2">{t("res.ask", { date: until })}</p>
                <p className="break-words rounded-chip bg-sand p-3 text-body text-ink" data-testid="ask-family-text">{askText}</p>
                <ul className={`${card} divide-y divide-line`}>
                  {missing.filter((f) => f.g.phone).map((f, i) => (
                    <li key={i} className="space-y-2 py-3" data-testid="ask-family">
                      <p className="break-words text-body font-semibold text-ink">{who(f.g)}</p>
                      <CopyShare text={askText} phone={f.g.phone!} testId="ask-family" />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-body text-ink-2">{t("res.late", { date: until })}</p>
            )}
          </section>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/events/[id]/results/page", ResultsPage);
