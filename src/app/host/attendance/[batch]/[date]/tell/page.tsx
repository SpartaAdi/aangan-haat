import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import { loadAbsent } from "@/lib/attendance/load";
import { absentText, dateInWindow, indiaToday, type AbsentTemplates } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "../../../BackToToday";
import { TellList } from "./TellList";

export const metadata = { title: "Tell absent parents" };
export const dynamic = "force-dynamic";

/**
 * WhatsApp backup for absentees (S6a). One chat per parent, with the message ready in the app's language — never a
 * group share, never a list of names, never the reason. The numbers are the host's own roster (host only).
 */
export default async function TellPage({ params }: { params: Promise<{ batch: string; date: string }> }) {
  const { batch, date } = await params;
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/attendance");
  if (!/^[0-9a-f-]{36}$/i.test(batch)) notFound();
  const today = indiaToday();
  if (!dateInWindow(date, today)) notFound();
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  const [list, t, locale] = await Promise.all([loadAbsent(supabase, batch, date), getTranslations("attendance"), getLocale() as Promise<Locale>]);
  if (!list) notFound();
  const tpl: AbsentTemplates = {
    greetName: t.raw("wa.greetName") as string,
    greet: t.raw("wa.greet") as string,
    body: t.raw("wa.body") as string,
    today: t.raw("wa.today") as string,
    onDay: t.raw("wa.onDay") as string,
    yourChild: t.raw("wa.yourChild") as string,
    sign: t.raw("wa.sign") as string,
  };
  const band = (b: string) => (b === "adults" ? t("adults") : t("ages", { band: b.replace("-", "–") }));
  const rows = list.rows.map((r) => {
    const text = absentText(tpl, { parentName: r.parent, child: r.child, batch: list.batch.name, dateText: dayMonth(date, locale), isToday: date === today, hostFirstName: list.host_first_name });
    return {
      e: r.e,
      title: r.child ?? r.parent ?? t("noName", { tail: r.phone.slice(-4) }),
      sub: [r.child && r.parent ? t("parentOf", { name: r.parent }) : null, band(r.age_band)].filter(Boolean).join(" · "),
      href: whatsappMessaging.whatsappLink(text, r.phone),
    };
  });

  return (
    <>
      <TopBar title={t("tellTitle")} start={<BackToToday href={`/host/attendance/${batch}/${date}`} label="tellBack" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h2 text-ink">{list.batch.name}</h1>
          <p className="text-body text-ink-2">{date === today ? `${t("today")} · ${dayDate(date, locale)}` : dayDate(date, locale)}</p>
          <p className="mt-2 text-small text-ink-3">{t("tellNote")}</p>
        </header>
        <TellList storeKey={`aangan.told.${batch}.${date}`} rows={rows} />
      </main>
    </>
  );
}
