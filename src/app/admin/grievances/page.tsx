import { withWords } from "@/i18n/words";
import { Lock } from "lucide-react";
import Link from "next/link";
import { KINDS, VIEWS, asKind, asView, loadGrievances, refText, type Grievance, type Kind, type Note, type View } from "@/lib/admin/grievances";
import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminST as ts, adminT as t } from "@/lib/admin/t";
import { card, messageStrings, requestNow, span, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { MessageButton } from "../MessageButton";
import { GrievanceActions, type ReplyStrings } from "./GrievanceActions";
import { NoteAdd, NoteDelete, type NoteStrings } from "./PrivateNotes";

const href = (view: View, kind: Kind | null) => {
  const q = new URLSearchParams();
  if (view !== "todo") q.set("view", view);
  if (kind) q.set("kind", kind);
  return `/admin/grievances${q.size ? `?${q}` : ""}`;
};

/** How many of the newest notes stay open; the rest are folded. */
const OPEN_NOTES = 2;

/**
 * /admin/grievances (S3b): acknowledge in 24 h, resolve in 15 days. Overdue in red.
 * S13g2: To do / Overdue / Resolved / All and the category, in the address; and private notes under each complaint, in a
 * row of their own, tinted and with a lock, so they can't be taken for the reply the person sees.
 */
async function GrievancesPage({ searchParams }: { searchParams: Promise<{ view?: string; kind?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const sp = await searchParams;
  const view = asView(sp.view);
  const kind = asKind(sp.kind);
  const list = await loadGrievances(await createSupabaseServer(), view, kind);
  const now = requestNow();
  const strings = messageStrings();
  const reply: ReplyStrings = {
    reply: t("grievances.reply"),
    acknowledge: t("grievances.acknowledge"),
    saveReply: t("grievances.saveReply"),
    resolve: t("grievances.resolve"),
    failed: t("common.failed"),
  };
  const note: NoteStrings = {
    add: ts("grievances.notes.add"),
    adding: ts("grievances.notes.adding"),
    hint: ts("grievances.notes.hint"),
    delete: ts("grievances.notes.delete"),
    sure: ts("grievances.notes.sure"),
    yes: ts("grievances.notes.yes"),
    keep: ts("grievances.notes.keep"),
    failed: t("common.failed"),
  };

  const timer = (g: Grievance) => {
    if (g.status === "resolved") return <span className="text-success">{t("grievances.resolvedAt", { time: adminDate(g.resolved_at ?? g.created_at) })}</span>;
    const left = Date.parse(g.due) - now;
    // Late or not comes from the database, the same answer the Overdue filter uses.
    const when = g.late ? t("grievances.late", { time: span(left) }) : t("grievances.left", { time: span(left) });
    const text = g.status === "open" ? t("grievances.ackBy", { time: adminDate(g.due), left: when }) : t("grievances.resolveBy", { time: adminDate(g.due), left: when });
    return <span className={g.late ? "font-semibold text-danger" : "text-ink-2"} data-testid={g.late ? "timer-late" : "timer"}>{text}</span>;
  };
  const notes = (items: Note[]) => (
    <ul className="space-y-2">
      {items.map((n) => (
        <li key={n.id} className="rounded-chip bg-surface px-3 py-2" data-testid="note">
          <span className="block whitespace-pre-wrap break-words text-body text-ink" data-testid="note-body">{n.body}</span>
          <span className="flex flex-wrap items-center justify-between gap-x-3 text-small text-ink-2">
            {adminDate(n.at)}
            <NoteDelete id={n.id} strings={note} />
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("grievances.title")}</h1>
      <p className="text-small text-ink-3">{t("grievances.intro")}</p>
      {!list ? (
        <p role="alert" className="text-body text-danger">{t("common.failed")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <nav aria-label={ts("grievances.views")} className="flex flex-wrap gap-2" data-testid="grievance-views">
              {VIEWS.map((v) => (
                <Link
                  key={v}
                  href={href(v, kind)}
                  aria-current={v === view ? "page" : undefined}
                  className={`pressable inline-flex min-h-11 items-center gap-1.5 rounded-pill border-[1.5px] px-4 text-body font-semibold ${v === view ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink"}`}
                  data-testid={`view-${v}`}
                >
                  {ts(`grievances.view.${v}`)} <span className="font-normal tabular-nums">{list.counts[v]}</span>
                </Link>
              ))}
            </nav>
            <form action="/admin/grievances" className="flex flex-wrap items-center gap-2">
              {view !== "todo" && <input type="hidden" name="view" value={view} />}
              <label htmlFor="kind" className="text-small font-semibold text-ink-2">{ts("grievances.kind")}</label>
              <select id="kind" name="kind" defaultValue={kind ?? ""} key={kind ?? ""} className="min-h-11 rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink" data-testid="kind">
                <option value="">{ts("grievances.anyKind")}</option>
                {KINDS.map((k) => <option key={k} value={k}>{t(`grievances.category.${k}`)}</option>)}
              </select>
              <button type="submit" className="pressable inline-flex min-h-11 items-center rounded-card border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink" data-testid="kind-show">{ts("grievances.show")}</button>
            </form>
          </div>
          {list.rows.length === 0 ? (
            <p className={`${card} p-6 text-body text-ink-2`} data-testid="grievances-none">
              {list.counts.all === 0 && !kind ? t("grievances.empty") : <>{ts("grievances.none")} <Link href="/admin/grievances?view=all" className="font-semibold text-brand underline underline-offset-4">{ts("grievances.seeAll")}</Link></>}
            </p>
          ) : (
            <>
              {list.rows.length < list.counts[view] && <p className="text-small text-ink-2" data-testid="grievances-some">{ts("grievances.some", { shown: list.rows.length, total: list.counts[view] })}</p>}
              <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
                <table className="stack-table w-full min-w-[1000px] border-collapse">
                  <thead className="border-b border-line">
                    <tr>{(["ref", "who", "complaint", "timer", "actions"] as const).map((c) => <th key={c} className={th}>{t(`grievances.col.${c}`)}</th>)}</tr>
                  </thead>
                  {list.rows.map((g) => (
                    <tbody key={g.id} className="border-b border-line last:border-0">
                      <tr data-testid="grievance-row">
                        <td className={`${td} whitespace-nowrap`}>
                          <span className="block font-display text-h2">{refText(g.ref)}</span>
                          <span className="block text-small text-ink-3">{adminDate(g.created_at)}</span>
                        </td>
                        <td data-label={t("grievances.col.who")} className={`${td} break-words`}>{g.person_name ?? t("common.dash")}</td>
                        <td data-label={t("grievances.col.complaint")} className={td}>
                          <span className="block text-small font-semibold text-ink-2">{t(`grievances.category.${g.category ?? "none"}`)} · {t(`grievances.status.${g.status}`)}</span>
                          <span className="block min-w-48 [overflow-wrap:anywhere] whitespace-pre-wrap">{g.body}</span>
                          {g.status === "resolved" && g.reply_note && <span className="mt-1 block whitespace-pre-wrap text-small text-ink-2 [overflow-wrap:anywhere]">{g.reply_note}</span>}
                        </td>
                        <td data-label={t("grievances.col.timer")} className={`${td} w-[220px] text-small`}>{timer(g)}</td>
                        <td className={`${td} w-[360px] space-y-3`}>
                          {g.status !== "resolved" && <GrievanceActions id={g.id} status={g.status} reply={g.reply_note ?? ""} strings={reply} />}
                          {g.has_phone ? <MessageButton target={{ kind: "grievance", id: g.id }} label={t("common.whatsapp")} strings={strings} variant="secondary" /> : <p className="text-small text-ink-3">{t("common.noPhone")}</p>}
                        </td>
                      </tr>
                      <tr data-testid="grievance-notes">
                        <td colSpan={5} className="px-3 pb-4">
                          <div className="max-w-2xl space-y-3 rounded-card bg-sand p-3">
                            <p className="text-small text-ink-2">
                              <span className="flex items-center gap-1.5 text-body font-semibold text-ink"><Lock className="size-4 shrink-0" aria-hidden />{ts("grievances.notes.title")}</span>
                              {ts("grievances.notes.only")}
                            </p>
                            {g.notes.length > 0 && notes(g.notes.slice(0, OPEN_NOTES))}
                            {g.notes.length > OPEN_NOTES && (
                              <details data-testid="notes-older">
                                <summary className="flex min-h-11 cursor-pointer items-center text-small font-semibold text-ink">{ts("grievances.notes.older", { count: g.notes.length - OPEN_NOTES })}</summary>
                                {notes(g.notes.slice(OPEN_NOTES))}
                              </details>
                            )}
                            <NoteAdd id={g.id} label={ts("grievances.notes.label", { ref: refText(g.ref) })} strings={note} />
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  ))}
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default withWords("app/admin/grievances/page", GrievancesPage);
