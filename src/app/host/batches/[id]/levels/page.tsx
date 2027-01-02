import { withWords } from "@/i18n/words";
import { Pencil, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { firstName } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { usedTool } from "@/lib/host/features";
import { loadPageOfBatch } from "@/lib/host/load";
import { loadHostLevels, loadTemplates } from "@/lib/levels/load";
import { levelsPath, progressPath, templatesFor } from "@/lib/levels/rules";
import { loadBatch } from "@/lib/roster/load";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";
import { LevelMarks } from "./LevelMarks";
import { LevelsEditor, type Start } from "./LevelsEditor";

export const metadata = { title: "Levels" };
export const dynamic = "force-dynamic";

/**
 * S13b · One class's levels: first the list (from a ready one), then mark each student. Only with both switches On:
 * otherwise back to the class. Attendance badges aren't shown here: they are for the parent's screen.
 */
async function LevelsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${levelsPath(id)}`);
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  const lang = (await getLocale()) === "hi" ? "hi" : "en";
  const [batch, data, templates, origin, t, tc] = await Promise.all([loadBatch(supabase, page.id, id), loadHostLevels(id), loadTemplates(lang), appOrigin(), getTranslations("levels"), getTranslations("common"), usedTool("levels_badges")]);
  if (!batch || !batch.active) notFound();
  if (!data) redirect(`/host/batches/${id}`);
  const editing = data.levels.length === 0 || sp.edit === "1";
  const starts: Start[] = [
    ...templatesFor(page.category).map((k) => ({ key: k, label: t(`template.${k}`), levels: templates[k] })),
    ...data.others.map((o) => ({ key: `copy-${o.id}`, label: t("copyFrom", { class: o.class }), levels: o.levels })),
  ];

  return (
    <>
      <TopBar title={t("row")} start={<BackLink href={editing && data.levels.length > 0 ? levelsPath(id) : `/host/batches/${id}`} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{batch.name}</h1>
          {!editing && data.students.length > 0 && <p className="mt-1 text-body text-ink-2">{t("intro")}</p>}
        </header>
        {editing ? (
          <LevelsEditor batch={id} saved={data.levels.map((l) => ({ key: l.id, id: l.id, name: l.name, meaning: l.meaning ?? "", reached: l.reached }))} starts={starts} />
        ) : (
          <>
            {data.students.length === 0 ? (
              <section className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="levels-empty">
                <Users className="mx-auto size-8 text-ink-3" aria-hidden />
                <h2 className="mt-2 font-display text-h2 text-ink">{t("noStudents")}</h2>
                <p className="mt-1 text-body text-ink-2">{t("noStudentsTip")}</p>
                <Link href={`/host/batches/${id}/add`} prefetch={false} className="pressable mt-3 inline-flex min-h-12 items-center justify-center rounded-card bg-brand px-5 text-body font-semibold text-white">
                  {t("addStudents")}
                </Link>
              </section>
            ) : (
              <LevelMarks
                batch={id}
                className={batch.name}
                me={firstName(account.profile.full_name) || page.name}
                links={`${origin}${progressPath("")}`}
                levels={data.levels}
                students={data.students}
                locale={lang}
              />
            )}
            <Link href={`${levelsPath(id)}?edit=1`} prefetch={false} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="levels-edit">
              <Pencil className="size-5" aria-hidden />
              {t("edit")}
            </Link>
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/batches/[id]/levels/page", LevelsPage);
