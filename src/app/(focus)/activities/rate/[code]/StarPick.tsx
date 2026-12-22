import { Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { POINTS, type Score } from "@/lib/trust/rules";

/**
 * S13e · Stars as plain radio buttons (server-rendered, work without JavaScript, arrow keys move between them). Each
 * choice is a big target with words, and the picked one also changes shape (filled star, thick border), not only colour.
 */
const input = "peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-chip opacity-0";
const box =
  "pressable flex rounded-chip border-2 border-line bg-surface text-ink-2 peer-checked:border-brand peer-checked:bg-brand-tint peer-checked:font-semibold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand peer-checked:[&_svg]:fill-current";

export async function OverallPick({ value }: { value: number | null }) {
  const t = await getTranslations("trust");
  const said = (n: number) => ` (${t("starN", { n })})`;
  return (
    <fieldset className="space-y-2" data-testid="rate-overall">
      <legend className="mb-2 font-display text-h2 text-ink">{t("overall")}</legend>
      {[...POINTS].reverse().map((n) => (
        <label key={n} className="relative block">
          <input type="radio" name="overall" value={n} required defaultChecked={value === n} className={input} data-testid={`overall-${n}`} />
          <span className={`${box} min-h-12 flex-wrap items-center gap-x-3 px-3 py-2 text-body`}>
            <span className="inline-flex text-warn-ink" aria-hidden>
              {POINTS.map((i) => (
                <Star key={i} className={i <= n ? "size-5" : "invisible size-5"} />
              ))}
            </span>
            <span className="min-w-0 break-words">
              {t(`star${n}`)}
              <span className="sr-only">{said(n)}</span>
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export async function ScorePick({ name, value }: { name: Score; value: number | null }) {
  const t = await getTranslations("trust");
  const said = (n: (typeof POINTS)[number]) => `${t("starN", { n })} (${t(`star${n}`)})`;
  return (
    <fieldset className="space-y-2" data-testid={`rate-${name}`}>
      <legend className="text-body-strong text-ink">{t(name)}</legend>
      <p className="break-words text-small text-ink-2">{t(`${name}Hint`)}</p>
      <div className="grid grid-cols-5 gap-1.5">
        {POINTS.map((n) => (
          <label key={n} className="relative block">
            <input type="radio" name={name} value={n} defaultChecked={value === n} className={input} data-testid={`${name}-${n}`} />
            <span className={`${box} min-h-12 flex-col items-center justify-center text-body`}>
              <Star className="size-4 text-warn-ink" aria-hidden />
              <span aria-hidden>{n}</span>
              <span className="sr-only">{said(n)}</span>
            </span>
          </label>
        ))}
      </div>
      <label className="relative inline-block">
        <input type="radio" name={name} value="" defaultChecked={value === null} className={input} data-testid={`${name}-none`} />
        <span className={`${box} min-h-11 items-center px-3 text-small`}>{t("noAnswer")}</span>
      </label>
    </fieldset>
  );
}
