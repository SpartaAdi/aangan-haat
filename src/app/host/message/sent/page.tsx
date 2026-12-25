import { Check, RotateCcw } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday, isIsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/time-range";
import { AHEAD_DAYS } from "@/lib/message/compose";
import { isSay } from "@/lib/message/ready";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadHostTrials } from "@/lib/trials/load";
import { trialsBetween } from "@/lib/trials/rules";
import { BackToToday } from "../../attendance/BackToToday";
import { AskButtons } from "../../fees/AskButtons";
import { Bubble } from "../words";
import { WaRows, type WaRow } from "./WaRows";

export const metadata = { title: "Message sent" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
type Q = Partial<Record<"m" | "did" | "on" | "from" | "to" | "days" | "slots" | "still", string>>;
type Sent = { batch: string | null; body: string; app: number; whatsapp: WaRow[] };

/**
 * R2b (part 2) · what one step did and whom it reached. Its own address, read from the database: it is still here after
 * WhatsApp closed the app, after Back and after a second tap. Only the host who sent it can open it.
 */
export default async function SentPage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/message");
  if (!q.m || !UUID.test(q.m)) redirect("/host/message");
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("message_sent", { p_id: q.m });
  if (error?.code === "P0002") redirect("/host/message");
  if (error) throw new Error("message_sent failed");
  const m = data as Sent;
  const [t, tm, tc, locale] = await Promise.all([getTranslations("tell"), getTranslations("message"), getTranslations("classTime"), getLocale() as Promise<Locale>]);

  const did = isSay(q.did) ? q.did : "own";
  const day = (d?: string) => (d && isIsoDate(d) ? d : null);
  const [on, from, to] = [day(q.on), day(q.from), day(q.to)];
  const words = (d: string | null) => (d ? dayDate(d, locale) : "");
  const count = (v?: string) => (v && /^\d{1,3}$/.test(v) ? Number(v) : 0);
  const still = (q.still ?? "").split("-");
  const stillOn = did === "no" && HHMM.test(still[0] ?? "") && HHMM.test(still[1] ?? "") ? timeRange(still[0], still[1]) : null;
  const title =
    did === "hol"
      ? tm("holidaySaved", { n: count(q.days) })
      : did === "week" && from
        ? t("did.week", { date: words(from) })
        : on && did !== "own"
          ? t(`did.${did === "xoff" || did === "soff" ? "off" : did === "week" ? "day" : did}`, { date: words(on) })
          : t("did.own");

  // S13g1: someone with a free trial on a day that has just changed. Aangan shows them the change.
  const today = indiaToday();
  const [trials, cancelled] = await Promise.all([
    did === "own" || did === "extra" || did === "soff" ? [] : loadHostTrials(supabase),
    did === "no" && on && on >= today && m.batch ? supabase.from("batch_cancel").select("session_date").eq("batch_id", m.batch).eq("session_date", on).maybeSingle() : null,
  ]);
  const ofPage = m.batch ? [m.batch] : did === "hol" ? (((await supabase.from("batch").select("id, business_id").eq("active", true)).data ?? []) as { id: string; business_id: string }[]).filter((b) => b.business_id === (data as { page: string }).page).map((b) => b.id) : [];
  const [t1, t2] = did === "hol" ? [from, to] : did === "week" ? [from, addDays(today, AHEAD_DAYS)] : [on, on];
  const off = did === "no" || did === "xoff" || did === "hol";
  const waiting = t1 && t2 ? ofPage.reduce((n, b) => n + trialsBetween(trials, b, t1, t2, off), 0) : 0;

  return (
    <>
      <TopBar title={tm("title")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12" data-testid="msg-sent" data-did={did}>
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-pill bg-success-tint text-success-ink">
            <Check className="size-6" strokeWidth={3} aria-hidden />
          </span>
          <div className="min-w-0 flex-1 pt-1.5">
            <h1 className="font-display text-h2 break-words text-ink" data-testid="msg-did">{title}</h1>
            {m.app > 0 && <p className="mt-0.5 text-body font-semibold text-success-ink" data-testid="msg-sent-app">{tm("sentApp", { n: m.app })}</p>}
            {stillOn && <p className="mt-0.5 text-body break-words text-ink" data-testid="msg-still">{tc("stillOn", { time: stillOn })}</p>}
          </div>
        </header>
        {did === "hol" && count(q.slots) > 0 && (
          <p className="rounded-chip bg-wait px-3 py-2 text-body text-warn-ink" data-testid="msg-holiday-slots">{tm("holidaySlots", { n: count(q.slots) })}</p>
        )}
        {waiting > 0 && (
          <p className="text-body break-words text-ink-2" data-testid="msg-trials">{tm(did === "hol" ? "trialNoteHoliday" : "trialNote", { n: waiting })}</p>
        )}
        <section className="space-y-3">
          <Bubble testId="msg-body">{m.body}</Bubble>
          <AskButtons ask={{ text: m.body, phone: null }} label={tm("share")} testId="msg-share" />
        </section>
        {m.whatsapp.length > 0 && (
          <section data-testid="msg-wa">
            <h2 className="text-body-strong text-ink">{tm("notOnApp", { n: m.whatsapp.length })}</h2>
            <p className="mt-0.5 text-small text-ink-2">{tm("notOnAppTip")}</p>
            <WaRows message={q.m} rows={m.whatsapp} />
          </section>
        )}
        <div className="space-y-1">
          <Button asChild variant="secondary">
            <Link href="/host/today" prefetch={false} data-testid="msg-done">{tm("done")}</Link>
          </Button>
          {cancelled?.data && (
            <Link href={`/host/batches/${m.batch}/time?undo=on&date=${on}`} prefetch={false} className="pressable flex min-h-12 items-center justify-center gap-2 text-body font-semibold text-brand" data-testid="msg-on-after-all">
              <RotateCcw className="size-5" aria-hidden />
              {t("onAfterAll")}
            </Link>
          )}
        </div>
      </main>
    </>
  );
}
