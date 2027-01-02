import { withWords } from "@/i18n/words";
import { FileText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { Inlines } from "@/components/aangan/legal/LegalMarkdown";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadIdea, type IdeaBody } from "@/lib/ideas/load";
import { disclaimerLine, termsLine } from "@/lib/ideas/rules";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const idea = await loadIdea((await params).slug);
  return { title: idea?.title ?? "Ideas and kits" };
}

const IDEA_SECTIONS = ["need", "start"] as const;
const KIT_SECTIONS = ["prepare", "timeline", "run", "group", "safety"] as const;

/**
 * S9 Part B · one business idea or kit. Words from the `idea` table; the permissions card quotes the Terms of Use word
 * for word and always ends with the disclaimer (Terms §5 "Your class, your responsibility"). "Host this" starts a new
 * draft page on the phone with type, category and title filled in: nothing is published.
 */
async function IdeaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const idea = await loadIdea(slug);
  if (!idea) notFound();
  const [t, tc] = await Promise.all([getTranslations("ideas"), getTranslations("common")]);
  const body: IdeaBody = idea.body ?? {};
  const sections = (idea.kind === "kit" ? KIT_SECTIONS : IDEA_SECTIONS).filter((k) => body[k]?.length);
  const lines = (k: (typeof sections)[number]): string[] => (k === "group" ? [body.group!] : body[k]!);
  const rules = idea.rules.map((r) => termsLine(r)).filter((x) => x !== null);
  const disclaimer = disclaimerLine();
  const card = "rounded-card border border-line bg-surface p-4";
  return (
    <>
      <TopBar title={idea.kind === "kit" ? t("kitTitle") : t("ideaTitle")} start={<BackLink href="/ideas" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {idea.status === "draft" && (
          <p className="rounded-card bg-wait p-3 text-small font-semibold text-warn-ink" data-testid="idea-draft-note">
            {t("draftNote")}
          </p>
        )}
        <section>
          <h1 className="break-words font-display text-h1 text-ink" data-testid="idea-title">{idea.title}</h1>
          {idea.summary && <p className="mt-2 text-body text-ink-2">{idea.summary}</p>}
          {body.what && <p className="mt-3 text-body text-ink">{body.what}</p>}
        </section>

        {sections.map((k) => (
          <section key={k} className={card}>
            <h2 className="text-small font-semibold text-ink-2">{t(`sections.${k}`)}</h2>
            {k === "group" ? (
              <p className="mt-2 text-body text-ink">{body.group}</p>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-body text-ink">
                {lines(k).map((line, i) => (
                  <li key={i} className="break-words">{line}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <section className={card} data-testid="idea-permissions">
          <h2 className="flex items-center gap-2 text-body font-semibold text-ink">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            {t("permissionsTitle")}
          </h2>
          {rules.length > 0 && (
            <ul className="mt-2 list-disc space-y-2 pl-5 text-small text-ink-2">
              {rules.map((items, i) => (
                <li key={i} className="break-words"><Inlines items={items} /></li>
              ))}
            </ul>
          )}
          <p className="mt-3 rounded-chip bg-sand p-3 text-small text-ink" data-testid="idea-disclaimer">
            {disclaimer ? <Inlines items={disclaimer} /> : null}{" "}
            <span className="text-ink-2">{t("fromTerms")}</span>{" "}
            <Link href="/terms" className="font-semibold text-brand underline underline-offset-4">{t("readTerms")}</Link>
          </p>
          <p className="mt-2 text-small text-ink-2" data-testid="idea-not-advice">
            {t("notAdvice")}{" "}
            <Link href="/ideas/disclaimer" prefetch={false} className="font-semibold text-brand underline underline-offset-4">{t("readDisclaimer")}</Link>
          </p>
        </section>
        <section className="pt-2">
          <Button asChild className="w-full">
            <Link href={`/onboarding/host?s=${idea.category === "other" ? 2 : 3}&new=1&idea=${idea.slug}`} prefetch={false} data-testid="idea-host-this">
              {t("hostThis")}
            </Link>
          </Button>
          <p className="mt-1.5 text-center text-small text-ink-2">{t("hostThisNote")}</p>
        </section>
      </main>
    </>
  );
}

export default withWords("app/(resident)/ideas/[slug]/page", IdeaPage);
