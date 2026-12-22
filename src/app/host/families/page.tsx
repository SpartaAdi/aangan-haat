import { MessageCircle, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { firstName } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFamilies } from "@/lib/families/load";
import { byGroup, canMessage, type Family } from "@/lib/families/rules";
import { showPhone } from "@/lib/roster/phone";
import { FamilyTags } from "./FamilyTags";

export const metadata = { title: "Families list" };
export const dynamic = "force-dynamic";

const button = "pressable inline-flex min-h-12 items-center justify-center rounded-card px-4 text-body font-semibold";

/**
 * S13b run 2 · the families a class host already deals with, one line each. Everything here she can already see on
 * Trial requests, Waitlist or Students; a number is in the data only where it is there too (the database decides).
 * Never a flat or tower, a level, attendance or a fee.
 */
export default async function FamiliesPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/families");
  const [list, t, tw, tt, tr, tc, locale] = await Promise.all([
    loadFamilies(),
    getTranslations("families"),
    getTranslations("hostWaitlist"),
    getTranslations("hostTrials"),
    getTranslations("roster"),
    getTranslations("common"),
    getLocale(),
  ]);
  if (list.ok && !list.data) redirect("/host/more");
  const families = list.ok ? (list.data ?? []) : [];
  const groups = byGroup(families);
  const day = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  const nameOf = (f: Family) => f.children.flatMap((c) => c.name ?? []).join(", ") || f.parent || tr("nameMissing");

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/host/more" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12" data-testid="families">
        <header className="space-y-1">
          <h1 className="break-words font-display text-h1 text-ink">{t("title")}</h1>
          <p className="text-body text-ink-2">{t("intro")}</p>
        </header>
        {!list.ok && (
          <section role="alert" className="space-y-2 rounded-card bg-surface p-5 text-center shadow-card">
            <p className="text-body text-ink">{t("loadFailed")}</p>
            <a href="/host/families" className={`${button} border-[1.5px] border-brand text-brand`}>{t("retry")}</a>
          </section>
        )}
        {list.ok && families.length === 0 && (
          <section className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="families-empty">
            <Users className="mx-auto size-8 text-ink-3" aria-hidden />
            <h2 className="mt-2 font-display text-h2 text-ink">{t("empty")}</h2>
            <p className="mt-1 text-body text-ink-2">{t("emptyTip")}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/host/batches" prefetch={false} className={`${button} bg-brand text-white`}>{t("addStudents")}</Link>
              <Link href="/host" prefetch={false} className={`${button} text-brand underline underline-offset-4`}>{t("sharePage")}</Link>
            </div>
          </section>
        )}
        {groups.length > 1 && (
          <nav aria-label={t("title")} className="flex flex-wrap gap-2">
            {groups.map(({ group, families: f }) => (
              <a key={group} href={`#g-${group}`} className="pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-1 text-body text-ink">
                {t(`group.${group}`)} · {f.length}
              </a>
            ))}
          </nav>
        )}
        {groups.map(({ group, families: inGroup }) => (
          <section key={group} id={`g-${group}`} className="scroll-mt-20 space-y-2" data-testid={`families-${group}`}>
            <h2 className="break-words text-body-strong text-ink">
              {t(`group.${group}`)} · {inGroup.length}
            </h2>
            {group !== "class" && <p className="text-small text-ink-2">{t(`note.${group}`)}</p>}
            {group === "asked" && (
              <Link href="/host/trials" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
                {t("openTrials")}
              </Link>
            )}
            <ul className="space-y-2">
              {inGroup.map((f) => {
                const named = f.children.filter((c) => c.name);
                return (
                  <li key={f.id} className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="family">
                    <div>
                      {named.length > 0 ? (
                        <>
                          {f.children.map((c, i) => (
                            <p key={i} className="break-words text-body-strong text-ink">
                              {t("child", { child: c.name ?? tr("nameMissing"), classes: c.classes.join(", ") })}
                            </p>
                          ))}
                          <p className="break-words text-small text-ink-2">{f.parent ? (f.children.every((c) => c.adult) ? f.parent : tt("parent", { parent: f.parent })) : tt("parentNoName")}</p>
                        </>
                      ) : (
                        <p className="break-words text-body-strong text-ink">
                          {t("child", { child: f.parent ?? tr("nameMissing"), classes: [...new Set(f.children.flatMap((c) => c.classes))].join(", ") })}
                        </p>
                      )}
                      {f.left && <p className="text-small text-ink-2">{t("leftOn", { date: day.format(new Date(`${f.left}T00:00:00Z`)) })}</p>}
                      {f.wrong && <p className="text-small font-semibold text-warn-ink">{tr("notThem")}</p>}
                    </div>
                    {f.phone && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="num-value text-body text-ink" data-testid="family-phone">+91 {showPhone(f.phone)}</p>
                        {canMessage(f) && (
                          <a
                            href={whatsappMessaging.whatsappLink(f.parent ? tw("hello", { parent: firstName(f.parent) ?? f.parent }) : tw("helloNoName"), f.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t("messageTo", { name: f.parent ?? nameOf(f) })}
                            className="pressable inline-flex min-h-11 items-center gap-2 rounded-card bg-whatsapp px-4 text-body font-semibold text-white"
                            data-testid="family-message"
                          >
                            <MessageCircle className="size-5 shrink-0" aria-hidden />
                            {t("message")}
                          </a>
                        )}
                      </div>
                    )}
                    <FamilyTags kind={f.kind} id={f.id} name={nameOf(f)} tags={f.tags} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {families.length > 0 && <p className="text-small text-ink-2" data-testid="families-seen">{t("seen")}</p>}
      </main>
    </>
  );
}
