import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Confirm } from "@/components/aangan/Confirm";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { enterChild, takeBackEntry } from "@/lib/events/actions";
import { loadChildNames } from "@/lib/events/load";
import { certificatePath, CHILD_MAX, ENTRY_CONSENT_VERSION, ENTRY_PROBLEMS, oneOf, type EventInfo } from "@/lib/events/rules";

const chip =
  "pressable inline-flex min-h-12 max-w-full cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 py-1 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";
const input = "block min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const link = "pressable flex min-h-11 w-fit items-center text-body font-semibold text-brand underline underline-offset-4";

/**
 * S13d2 · a parent's own children in this competition: enter one (first name + the unticked child-4 box), see what is
 * recorded, take one back. Only for someone Going with children, only their own entries. Plain forms, no script of ours.
 */
export async function Entries({ e, childCount, said, locale }: { e: EventInfo; childCount: number; said?: string; locale: Locale }) {
  const entries = e.entries ?? [];
  const room = !!e.can_enter && entries.length < childCount;
  const [t, tc, names] = await Promise.all([getTranslations("event.entry"), getTranslations("consentChild"), room ? loadChildNames() : Promise.resolve([])]);
  const host = e.host ?? tc("theHost");
  const problem = oneOf(ENTRY_PROBLEMS, said);
  const note = said === "done" && entries.length > 0 ? t("done", { host }) : said === "removed" ? t("removed") : null;
  if (entries.length === 0 && !e.can_enter && !problem && !note) return null;
  const has = new Set(entries.map((x) => x.child.trim().toLowerCase()));
  const saved = [...new Map(names.map((n) => [n.trim().toLowerCase(), n.trim()])).entries()].filter(([k, n]) => k && !has.has(k) && n.length <= CHILD_MAX).map(([, n]) => n);
  // Beside the form it is about, not above a list of other children.
  const alert = problem && <p id="entry-problem" role="alert" className="scroll-mt-20 break-words rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="entry-problem">{t(`problem.${problem}`)}</p>;
  return (
    <section id="entry" className="scroll-mt-20 space-y-4 rounded-card bg-surface p-4 shadow-card" data-testid="entry">
      <header>
        <h2 className="break-words font-display text-h2 text-ink">{t(entries.length > 0 ? "titleDone" : "title")}</h2>
        {room && e.enter_until && <p className="text-small text-ink-2">{t("until", { date: dayDate(e.enter_until, locale) })}</p>}
      </header>
      {note && <p role="status" className="break-words text-body font-semibold text-success-ink" data-testid="entry-said">{note}</p>}
      {!room && alert}
      {entries.length > 0 && (
        <ul className="divide-y divide-line">
          {entries.map((x) => (
            <li key={x.id} className="py-2" data-testid="entry-row">
              <p className="break-words text-body font-semibold text-ink">{x.child}</p>
              <p className="break-words text-body text-ink-2" data-testid="entry-result">{x.result ? t(`result.${x.result}`) : t("notYet")}</p>
              {x.result && <Link href={certificatePath(x.id)} prefetch={false} className={link} data-testid="entry-certificate">{t("certificate")}</Link>}
              <Confirm label={t("takeBack")} question={t("sure", { child: x.child })} body={t("sureBody")} yes={t("yes")} no={t("no")} action={takeBackEntry} hidden={{ entry: x.id, event: e.id }} testId="entry-remove" />
            </li>
          ))}
        </ul>
      )}
      {room && (
        <form action={enterChild} className="group/entry space-y-4 border-line [ul+&]:border-t [ul+&]:pt-4" data-testid="entry-form">
          <input type="hidden" name="event" value={e.id} />
          <input type="hidden" name="version" value={ENTRY_CONSENT_VERSION} />
          <input type="hidden" name="locale" value={locale} />
          {alert}
          {saved.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-body-strong text-ink">{t("which")}</legend>
              <div className="flex flex-wrap gap-2">
                {saved.map((n) => (
                  <label key={n} className={chip}>
                    <input type="radio" name="pick" value={n} required className="size-5 shrink-0 accent-brand" data-testid="entry-pick" />
                    <span className="min-w-0 break-words">{n}</span>
                  </label>
                ))}
                <label className={chip}>
                  <input type="radio" name="pick" value="" required className="size-5 shrink-0 accent-brand" data-testid="entry-other" />
                  {t("another")}
                </label>
              </div>
            </fieldset>
          )}
          <div className={saved.length > 0 ? "hidden space-y-1.5 group-has-[[value='']:checked]/entry:block" : "space-y-1.5"}>
            <label htmlFor="child" className="block text-body-strong text-ink">{t("name")}</label>
            <input id="child" name="child" className={input} maxLength={CHILD_MAX} autoComplete="off" required={saved.length === 0} data-testid="entry-name" />
          </div>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" name="agree" value="1" required className="mt-1 size-6 shrink-0 accent-brand" data-testid="entry-box" />
            <span className="min-w-0 break-words text-body text-ink" data-testid="entry-words">{t("box", { host })}</span>
          </label>
          <SubmitButton
            label={t("enter")}
            className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white disabled:opacity-60"
            testId="entry-save"
          />
          <Link href="/privacy" prefetch={false} className={link}>{tc("privacy")}</Link>
        </form>
      )}
      {e.can_enter && childCount === 0 && e.state === "open" && <p className="break-words text-body text-ink-2" data-testid="entry-none">{t("addChild")}</p>}
    </section>
  );
}
