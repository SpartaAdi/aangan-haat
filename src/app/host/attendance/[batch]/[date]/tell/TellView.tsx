import { getLocale, getTranslations } from "next-intl/server";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import type { AbsentList } from "@/lib/attendance/load";
import { absentText, type AbsentTemplates, type IsoDate } from "@/lib/attendance/rules";
import { BackToToday } from "../../../BackToToday";
import { TellList } from "./TellList";

/**
 * The absent list of one class (S6a), shared by the normal class and a second class (S13c: `time` set, so the message
 * says which class). `base` = that class's Mark attendance address.
 */
export async function TellView({ list, date, today, base, storeKey, time }: { list: AbsentList; date: IsoDate; today: IsoDate; base: string; storeKey: string; time?: string }) {
  const [t, locale] = await Promise.all([getTranslations("attendance"), getLocale() as Promise<Locale>]);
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
  const batch = time ? `${list.batch.name} (${time})` : list.batch.name;
  const rows = list.rows.map((r) => {
    const text = absentText(tpl, { parentName: r.parent, child: r.child, batch, dateText: dayMonth(date, locale), isToday: date === today, hostFirstName: list.host_first_name });
    return {
      e: r.e,
      title: r.child ?? r.parent ?? t("noName", { tail: r.phone.slice(-4) }),
      sub: [r.child && r.parent ? t("parentOf", { name: r.parent }) : null, band(r.age_band)].filter(Boolean).join(" · "),
      href: whatsappMessaging.whatsappLink(text, r.phone),
      text,
    };
  });

  return (
    <>
      <TopBar title={t("tellTitle")} start={<BackToToday href={base} label="tellBack" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h2 text-ink">{batch}</h1>
          <p className="text-body text-ink-2">{date === today ? `${t("today")} · ${dayDate(date, locale)}` : dayDate(date, locale)}</p>
          <p className="mt-2 text-small text-ink-3">{t("tellNote")}</p>
        </header>
        <TellList storeKey={storeKey} rows={rows} backHref={base} />
      </main>
    </>
  );
}
