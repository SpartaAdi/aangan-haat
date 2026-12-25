import { CalendarCheck, CalendarPlus, CalendarRange, Check, ChevronRight, Clock, Plus, UserPlus, UserX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import type { HostNotice } from "@/lib/attendance/load";
import { dayState } from "@/lib/attendance/rules";
import { nthKey } from "@/lib/attendance/slots";
import type { Queue, TodayRow } from "@/lib/host/queue";
import { timeRange } from "@/lib/host/timings";
import { cn } from "@/lib/utils";
import { SeenMarker } from "../attendance/SeenMarker";
import { Lead, LeadButton, LeadNote, LeadTitle } from "./Lead";

/** Notes shown in full on one class; the rest are counted and stand on the names in Mark attendance. */
const NOTES = 3;

/** "Aarav · Running late · Sick": who, what, and the reason the parent picked. */
async function noteText(n: HostNotice, locale: Locale): Promise<string> {
  const [t, ta] = await Promise.all([getTranslations("today"), getTranslations("attendance")]);
  const [from = "", to = ""] = dateRange(n.from, n.to, locale).split("–");
  const what =
    n.kind === "late" ? t("noticeLate") : n.kind === "absent" ? t("noticeAbsent") : n.from === n.to ? t("noticeLeaveOne", { date: dateRange(n.from, n.to, locale) }) : t("noticeLeave", { from, to });
  return [n.child ?? n.parent ?? ta("noName", { tail: n.tail ?? "" }), what, n.reason ? ta(`reasons.${n.reason}`) : null].filter(Boolean).join(" · ");
}
const NoteIcon = ({ kind }: { kind: HostNotice["kind"] }) => {
  const I = kind === "late" ? Clock : kind === "absent" ? UserX : CalendarRange;
  return <I className="mt-0.5 size-5 shrink-0" aria-hidden />;
};

/** The parents' notes of one class. Only the ones that really stand on the screen are marked as seen for the parent. */
async function Notes({ notes, href, locale, lead = false }: { notes: HostNotice[]; href: string; locale: Locale; lead?: boolean }) {
  if (!notes.length) return null;
  const t = await getTranslations("queue");
  const shown = notes.slice(0, NOTES);
  const texts = await Promise.all(shown.map((n) => noteText(n, locale)));
  const line = cn("flex items-start gap-2 text-small font-semibold", lead ? "text-white" : "text-warn-ink");
  return (
    // One tap on the notes opens that class's attendance, where each note stands beside its child.
    <Link href={href} prefetch={false} className={cn("pressable flex min-h-11 flex-col justify-center gap-1", lead && "rounded-chip bg-white/10 px-3 py-2")} data-testid="parent-notes">
      {shown.map((n, i) => (
        <span key={n.id} className={line} data-testid="parent-notice" data-kind={n.kind}>
          <NoteIcon kind={n.kind} />
          <span className="min-w-0 break-words" data-testid="parent-notice-text">{texts[i]}</span>
        </span>
      ))}
      {notes.length > NOTES && (
        <span className={cn(line, "underline underline-offset-4")} data-testid="parent-notices-more">
          {t("moreNotes", { n: notes.length - NOTES })}
        </span>
      )}
      <SeenMarker ids={shown.filter((n) => !n.seen).map((n) => n.id)} />
    </Link>
  );
}

/** What is special about this class today: a moved time, an extra or second class, and the page when there are several. */
async function Tags({ row: r, several, lead = false }: { row: TodayRow; several: boolean; lead?: boolean }) {
  const [t, ts] = await Promise.all([getTranslations("today"), getTranslations("slot")]);
  const tag = cn("inline-block rounded-chip px-2 py-0.5 text-small font-semibold", lead ? "bg-white/15 text-white" : "bg-brand-tint text-brand");
  return (
    <>
      {r.changed && (
        <span className={cn(tag, !lead && "bg-wait text-warn-ink")} data-testid="today-time-changed">
          {t("timeChanged")}
        </span>
      )}
      {r.extra && (
        <span className={tag} data-testid="today-extra">
          {t("extraChip")}
        </span>
      )}
      {r.slot && (
        <span className={tag} data-testid="today-slot">
          {[ts(nthKey(r.slot.n)), r.slot.picked ? ts("picked") : null].filter(Boolean).join(" · ")}
        </span>
      )}
      {several && (
        <span className="line-clamp-1 min-w-0 break-all" title={r.page} data-testid="today-batch-when">
          {r.page}
        </span>
      )}
    </>
  );
}

async function statusText(r: TodayRow): Promise<string> {
  const t = await getTranslations("today");
  if (r.cancelled) return t("cancelled");
  if (r.expected === 0) return t("nobody");
  const st = dayState(r);
  if (st === "not") return t("notMarked");
  return st === "done" ? t("marked", { present: r.present, expected: r.expected }) : t("partial", { marked: r.present + r.absent, expected: r.expected });
}

const batchHref = (r: TodayRow) => `/host/batches/${r.batch}`;

/** The first card when there is a class to mark: which, when, how many, who won't come, and Mark attendance. */
export async function ClassLead({ queue, notes, several, locale }: { queue: Queue; notes: HostNotice[]; several: boolean; locale: Locale }) {
  const r = queue.lead!;
  const [t, tt, ts, status] = await Promise.all([getTranslations("queue"), getTranslations("today"), getTranslations("students"), statusText(r)]);
  return (
    <Lead
      over={`${t(queue.when)} · ${timeRange(r.start, r.end)}`}
      data-testid="today-batch"
      data-lead="1"
      title={
        <Link href={batchHref(r)} prefetch={false} aria-label={t("changeLabel", { batch: r.name })} className="pressable flex min-h-11 items-center justify-between gap-3" data-testid="lead-batch">
          <LeadTitle small={r.name.length > 24}>{r.name}</LeadTitle>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-pill border-[1.5px] border-white/40 py-1 pr-1.5 pl-3 text-small font-bold">
            {t("change")}
            <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      }
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-lead-sub">
        <span>
          {ts("count", { n: r.expected })} · <span data-testid="today-batch-status">{status}</span>
        </span>
        <Tags row={r} several={several} lead />
      </div>
      <Notes notes={notes} href={r.href} locale={locale} lead />
      <div className="pt-1.5">
        <LeadButton href={r.href} icon={<CalendarCheck aria-hidden />} data-testid="tile-attendance">
          {tt("tileAttendance")}
        </LeadButton>
      </div>
    </Lead>
  );
}

/** No class to mark: a class without students, everything marked, or no class today. */
export async function QuietLead({ queue, next, addHref, day, today }: { queue: Queue; next: string | null; addHref: string; day: string; today: string }) {
  const [t, tt] = await Promise.all([getTranslations("queue"), getTranslations("today")]);
  const e = queue.empty;
  if (e)
    return (
      <Lead over={`${t("today")} · ${timeRange(e.start, e.end)}`} title={<LeadTitle small={e.name.length > 24}>{e.name}</LeadTitle>} data-testid="today-batch" data-lead="1">
        <LeadNote data-testid="today-batch-status">{t("noStudents")}</LeadNote>
        <div className="space-y-2 pt-1.5">
          <LeadButton href={`/host/batches/${e.batch}/add`} icon={<UserPlus aria-hidden />} data-testid="lead-add-students">
            {t("addStudents")}
          </LeadButton>
          <LeadButton href="/host/attendance?pick=1" quiet icon={<CalendarCheck aria-hidden />} data-testid="tile-attendance">
            {t("markOther")}
          </LeadButton>
        </div>
      </Lead>
    );
  const done = queue.marked > 0;
  return (
    <Lead over={t("today")} title={<LeadTitle>{done ? t("allMarked") : tt("noClassesTitle")}</LeadTitle>} data-testid={done ? "all-marked" : "no-class-today"}>
      {next && <LeadNote data-testid="today-next">{next}</LeadNote>}
      {!done && <LeadNote>{tt("noClassesTip2")}</LeadNote>}
      <div className="space-y-2 pt-1.5">
        <LeadButton href={done ? "/host/today/extra" : `/host/today/extra?date=${today}`} quiet={done} icon={<CalendarPlus aria-hidden />} data-testid="lead-extra">
          {done ? t("extra") : tt("extraToday")}
        </LeadButton>
        <LeadButton href="/host/attendance?pick=1" quiet icon={<CalendarCheck aria-hidden />} data-testid="tile-attendance">
          {t("markOther")}
        </LeadButton>
      </div>
      {!done && (
        <Link href={addHref} prefetch={false} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-lead-sub underline underline-offset-4" data-testid="every-week">
          {tt("everyWeekInstead", { day })}
        </Link>
      )}
    </Lead>
  );
}

/** A host with a page and nothing on it yet: the one first step. */
export async function FirstStep({ kind, href }: { kind: "Batch" | "Dish" | "Item"; href: string }) {
  const t = await getTranslations("queue");
  return (
    <Lead over={t("firstStep")} title={<LeadTitle>{t(`first${kind}`)}</LeadTitle>} data-testid="first-step">
      <LeadNote>{t(`first${kind}Note`)}</LeadNote>
      <div className="pt-1.5">
        <LeadButton href={href} icon={<Plus aria-hidden />} data-testid="empty-cta">
          {t("start")}
        </LeadButton>
      </div>
    </Lead>
  );
}

/** Today's other classes, each on a line with its own Mark button. The name opens the batch, the button its attendance. */
export async function LaterToday({ queue, notes, several, locale }: { queue: Queue; notes: Map<string, HostNotice[]>; several: boolean; locale: Locale }) {
  if (!queue.later.length) return null;
  const t = await getTranslations("queue");
  const status = await Promise.all(queue.later.map(statusText));
  return (
    <section aria-labelledby="later-h">
      <h2 id="later-h" className="font-display text-h2 text-ink">{t(queue.heading === "marked" ? "markedToday" : queue.heading)}</h2>
      <ul className="lines" data-testid="today-batches">
        {queue.later.map((r, i) => {
          const done = !r.cancelled && r.expected > 0 && dayState(r) === "done";
          const plain = r.cancelled || r.expected === 0;
          return (
            <li key={r.key} className="space-y-1 py-3" data-testid="today-batch">
              <div className="flex items-center gap-3">
                {/* A marked class opens what was marked; one still to mark opens its batch (its button marks). */}
                <Link href={done || r.cancelled ? r.href : batchHref(r)} prefetch={false} className="pressable block min-h-11 min-w-0 flex-1" data-testid="today-batch-open">
                  <span className="flex items-center gap-1 text-body-strong text-ink">
                    <span className="min-w-0 break-words">{r.name}</span>
                    <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                  </span>
                  <span className="block text-small text-ink-2">
                    <span data-testid="today-batch-title">{timeRange(r.start, r.end)}</span>
                    {!r.cancelled && (
                      <>
                        {"\u00a0· "}
                        <span data-testid="today-batch-status">{status[i]}</span>
                      </>
                    )}
                  </span>
                </Link>
                {r.cancelled ? (
                  <span className="shrink-0 rounded-chip bg-danger-tint px-2 py-0.5 text-small font-semibold text-danger" data-testid="today-batch-status">{status[i]}</span>
                ) : done ? (
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-pill bg-success-tint text-success-ink">
                    <Check className="size-5" strokeWidth={3} />
                  </span>
                ) : (
                  !plain && (
                    <Link
                      href={r.href}
                      prefetch={false}
                      aria-label={t("markLabel", { batch: r.name })}
                      className="pressable inline-flex min-h-11 shrink-0 items-center rounded-card bg-brand-tint px-4 text-body font-bold text-lead-ink"
                      data-testid="mark-later"
                    >
                      {t("mark")}
                    </Link>
                  )
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-2 empty:hidden">
                <Tags row={r} several={several} />
              </div>
              <Notes notes={notes.get(r.key) ?? []} href={r.href} locale={locale} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What parents wrote for the coming days (leave), and what an alert about it shows on a locked phone. */
export async function FromParents({ notes, today, locale }: { notes: HostNotice[]; today: string; locale: Locale }) {
  if (!notes.length) return null;
  const [t, tt, ta, texts] = await Promise.all([getTranslations("queue"), getTranslations("today"), getTranslations("alerts"), Promise.all(notes.map((n) => noteText(n, locale)))]);
  return (
    <section aria-labelledby="from-parents">
      <h2 id="from-parents" className="font-display text-h2 text-ink">{tt("fromParents")}</h2>
      <ul className="lines" data-testid="from-parents">
        {notes.map((n, i) => (
          <li key={n.id}>
            <Link href={`/host/attendance/${n.batch}/${today}`} prefetch={false} className="pressable flex min-h-14 items-center gap-3 py-2" data-testid="parent-notice" data-kind={n.kind}>
              <span className="text-warn-ink">
                <NoteIcon kind={n.kind} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-body-strong text-ink" data-testid="parent-notice-text">{texts[i]}</span>
                <span className="block break-words text-small text-ink-2">
                  {n.batch_name} · {timeRange(n.start)}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <SeenMarker ids={notes.filter((n) => !n.seen).map((n) => n.id)} />
      <p className="text-small text-ink-3">{t("alerts", { note: ta("lockNote") })}</p>
    </section>
  );
}
