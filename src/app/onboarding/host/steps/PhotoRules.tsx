import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";

/** What a photo may show, before the first one is picked. Same words in set-up and on My page › Photos. */
export function PhotoRules({ why = true }: { why?: boolean }) {
  const t = useTranslations("photos");
  const ts = useTranslations("setup");
  return (
    <>
      <p className="text-body text-ink-2">
        {t("intro")} {why && ts("whyPhotos")}
      </p>
      <div className="flex gap-3 rounded-card border-[1.5px] border-warn/40 bg-surface p-3" role="note">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
        <div>
          <p className="text-body font-semibold text-ink">{t("noChildren")}</p>
          <p className="mt-0.5 text-small text-ink-2">{t("noPersonal")}</p>
        </div>
      </div>
    </>
  );
}

/** Ideas come after the one action. */
PhotoRules.Ideas = function Ideas() {
  const t = useTranslations("photos");
  return (
    <section>
      <h2 className="text-small font-semibold text-ink-3">{t("ideasTitle")}</h2>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-small text-ink-2">
        {(["s1", "s2", "s3"] as const).map((k) => (
          <li key={k}>{t(`ideas.${k}`)}</li>
        ))}
      </ul>
    </section>
  );
};
