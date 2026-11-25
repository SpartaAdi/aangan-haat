import { FileText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HelpButton } from "../HelpButton";
import { SupportEmail } from "../SupportEmail";
import { TopBar } from "../TopBar";

/** Placeholder until the Legal Pack text is plugged in (S12). States plainly that it's a placeholder. */
export async function LegalPlaceholder({ kind }: { kind: "terms" | "privacy" }) {
  const t = await getTranslations("legal");
  return (
    <>
      <TopBar title={t(`${kind}.title`)} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <div className="flex items-start gap-3 rounded-card bg-brand-tint p-4">
          <FileText className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <p className="text-body text-ink">{t("placeholder")}</p>
        </div>
        <h1 className="font-display text-h1 text-ink">{t(`${kind}.title`)}</h1>
        <ul className="space-y-2">
          {(["p1", "p2", "p3"] as const).map((k) => (
            <li key={k} className="flex gap-2.5 text-body text-ink-2">
              <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-pill bg-marigold" />
              <span className="min-w-0 break-words">{t(`${kind}.${k}`)}</span>
            </li>
          ))}
        </ul>
        <HelpButton className="w-full" />
        <SupportEmail />
      </main>
    </>
  );
}
