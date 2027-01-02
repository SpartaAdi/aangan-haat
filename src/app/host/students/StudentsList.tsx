"use client";

import { ChevronDown, MessageCircle, Search, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { makeInvite } from "../batches/actions";
import { findStudents } from "./find";
import { StudentCard, StudentRow, useFreshList, type RosterBatch, type StudentItem } from "./StudentRow";

// The card (a sheet) loads on the first tap on a name.

/** The find box shows from this many students; a shorter list is read faster than it is searched. */
const FIND_FROM = 9;
/** 150 names load in pieces, so a long list opens as fast as a short one. */
const PIECE = 40;

const addLink = "pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand";

/**
 * R2a · everyone in one list. The strips (one per batch) come ready from the server; here is only what answers at once:
 * the find box, the batch chips, the pieces. The chosen batch stands in the address (?b=), so Back returns to it.
 */
export function StudentsList({ batches, items, strips, start, card = null }: { batches: RosterBatch[]; items: StudentItem[]; strips: Record<string, ReactNode>; start: string | null; /** R4b: the student whose card opens at once (?s=). */ card?: string | null }) {
  const t = useTranslations("roster");
  const ts = useTranslations("students");
  const [picked, setPicked] = useState(start);
  const [asked, setAsked] = useState("");
  const [shown, setShown] = useState(PIECE);
  const [openId, setOpenId] = useState(card);
  const box = useRef<HTMLInputElement>(null);
  useFreshList();
  // Letters typed before this script ran are already in the box: search for them too.
  useEffect(() => setAsked(box.current?.value ?? ""), []);

  const only = batches.length === 1 ? batches[0]!.id : picked;
  const { here, left } = findStudents(items, only, asked);
  const everyone = items.filter((i) => i.row.status !== "left").length;
  const open = items.find((i) => i.row.enrollment_id === openId) ?? null;
  const pick = (id: string | null) => {
    setPicked(id);
    setShown(PIECE);
    window.history.replaceState(null, "", id ? `?b=${id}` : window.location.pathname);
  };
  const q = asked.trim().toLowerCase();
  const lang = useLocale() as "en" | "hi";
  // F4 (A11) · "3 parents haven't joined", once per batch, with the link one tap away. Each parent gets their own link, in
  // their own chat: the same invite as on the child's card (where the language, Copy and "stop the link" still are).
  const send = (i: StudentItem) =>
    void makeInvite(i.batch.id, i.row.student.id, lang).then(
      (r) => (r.ok ? window.location.assign(r.whatsapp) : void notify(t(`inviteProblem.${r.problem === "paused" || r.problem === "busy" || r.problem === "confirmed" ? r.problem : "failed"}`))),
      () => void notify(t("inviteProblem.failed")),
    );
  const sendBtn = (i: StudentItem) => (
    <button type="button" onClick={() => send(i)} aria-label={`${ts("sendLink")}: ${nameOf(i)}`} className="pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill bg-whatsapp-tint px-3 text-small font-bold text-ink" data-testid="send-link">
      <MessageCircle className="size-4.5 shrink-0" aria-hidden />
      {ts("sendLink")}
    </button>
  );
  const nameOf = (i: StudentItem) => i.row.student.child_first_name ?? i.row.student.parent_name ?? t("nameMissing");
  const notJoined = (of: StudentItem[]) => {
    const away = of.filter((i) => i.row.student.consent_state !== "parent_confirmed" && i.row.student.parent_phone);
    if (!away.length) return null;
    const said = ts(away.every((i) => i.row.student.age_band === "adults") ? "notJoinedAdultN" : "notJoinedN", { n: away.length });
    const who = (i: StudentItem) => (
      <span className="flex items-center justify-between gap-3 py-1">
        <span className="min-w-0 break-words text-body text-ink">{nameOf(i)}</span>
        {sendBtn(i)}
      </span>
    );
    return away.length === 1 ? (
      <div className="rounded-card bg-wait px-3 py-1" data-testid="not-joined">
        <p className="text-small font-semibold text-warn-ink">{said}</p>
        {who(away[0]!)}
      </div>
    ) : (
      <details className="group/away rounded-card bg-wait px-3" data-testid="not-joined">
        <summary className="pressable flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-small font-semibold text-warn-ink [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 break-words">
            {said} · <span className="underline underline-offset-4">{ts("sendLink")}</span>
          </span>
          <ChevronDown className="size-5 shrink-0 transition-transform duration-200 ease-out group-open/away:rotate-180" aria-hidden />
        </summary>
        <ul className="lines pb-1">
          {away.map((i) => (
            <li key={i.row.enrollment_id}>{who(i)}</li>
          ))}
        </ul>
        <p className="pb-2 text-small text-ink-2">{ts("ownLink")}</p>
      </details>
    );
  };
  // Everyone, several batches, nothing typed: batch by batch, each under its name. A row then doesn't name its batch.
  const grouped = !only && !asked && batches.length > 1;
  const visible = here.slice(0, shown);
  const row = (i: StudentItem) => (
    <StudentRow key={i.row.enrollment_id} facts={i.facts} byParent={!!q && !i.row.student.child_first_name?.toLowerCase().includes(q)} open={openId === i.row.enrollment_id} onOpen={() => setOpenId(i.row.enrollment_id)} />
  );
  const chip = (id: string | null, name: string) => (
    <li key={id ?? "all"} className="shrink-0">
      <a
        href={id ? `?b=${id}` : "/host/students"}
        aria-current={picked === id ? "true" : undefined}
        onClick={(e) => {
          e.preventDefault();
          pick(id);
        }}
        className={cn("pressable inline-flex min-h-11 max-w-64 items-center rounded-pill border-[1.5px] px-4 py-1 text-body font-semibold", picked === id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
        data-testid="batch-chip"
      >
        <span className="min-w-0 break-words">{name}</span>
      </a>
    </li>
  );

  return (
    <>
      {everyone >= FIND_FROM && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            ref={box}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="words"
            aria-label={ts("findLabel")}
            placeholder={ts("find")}
            onInput={(e) => {
              setAsked(e.currentTarget.value);
              setShown(PIECE);
            }}
            className="min-h-13 w-full rounded-card border-[1.5px] border-field bg-surface pr-12 pl-11 text-body text-ink outline-none placeholder:text-ink-3 focus:border-brand [&::-webkit-search-cancel-button]:hidden"
            data-testid="find-student"
          />
          {asked && (
            <button
              type="button"
              aria-label={ts("clear")}
              onClick={() => {
                box.current!.value = "";
                box.current!.focus();
                setAsked("");
              }}
              className="pressable absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center text-ink-3"
              data-testid="find-clear"
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </div>
      )}
      {batches.length > 1 && (
        <ul className="snap-row -mx-4 flex gap-2 overflow-x-auto px-4" aria-label={ts("batchesLabel")} data-testid="batch-chips">
          {chip(null, ts("all"))}
          {batches.map((b) => chip(b.id, b.name))}
        </ul>
      )}
      {only && !asked && strips[only]}

      <section className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3">
          <h2 className="min-w-0 flex-1 text-body-strong text-ink" aria-live="polite" data-testid="student-count">
            {ts("count", { n: here.length })}
          </h2>
          {only ? (
            <Link href={`/host/batches/${only}/add`} prefetch={false} className={addLink} data-testid="add-students">
              <UserPlus className="size-5 shrink-0" aria-hidden />
              {t("addStudents")}
            </Link>
          ) : (
            // Several batches and none chosen: asked first, so nobody lands in the wrong one.
            <details className="group open:basis-full" data-testid="add-students">
              <summary className={cn(addLink, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
                <UserPlus className="size-5 shrink-0" aria-hidden />
                {t("addStudents")}
              </summary>
              <div className="rounded-card bg-surface p-4 shadow-card">
                <p className="text-body-strong text-ink">{ts("whichBatch")}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {batches.map((b) => (
                    <li key={b.id}>
                      <Link href={`/host/batches/${b.id}/add`} prefetch={false} className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line bg-surface px-4 py-1 text-body font-semibold text-ink" data-testid="add-to-batch">
                        {b.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
        </div>
        {here.length > 0 && grouped ? (
          <div className="space-y-4" data-testid="students">
            {batches.map((b) => {
              const of = here.filter((i) => i.batch.id === b.id);
              const rows = visible.filter((i) => i.batch.id === b.id);
              return (
                rows.length > 0 && (
                  <section key={b.id} className="space-y-1" aria-label={b.name} data-testid="students-batch">
                    <h3 className="break-words pt-1 font-display text-h2 text-ink">
                      {b.name} <span className="text-ink-2 tabular-nums">{of.length}</span>
                    </h3>
                    {notJoined(of)}
                    <ul className="group/list lines">{rows.map(row)}</ul>
                  </section>
                )
              );
            })}
          </div>
        ) : here.length > 0 ? (
          <>
            {!asked && notJoined(here)}
            <ul className="group/list lines" data-all={!only || undefined} data-testid="students">
              {visible.map(row)}
            </ul>
          </>
        ) : asked ? (
          left.length === 0 && <p className="py-3 text-body text-ink-2" data-testid="find-nobody">{ts("nobody")}</p>
        ) : (
          <div className="rounded-card bg-surface p-4 shadow-card" data-testid="no-students">
            <p className="text-body-strong text-ink">{t("noStudentsTitle")}</p>
            <p className="mt-1 text-body text-ink-2">{t("noStudentsTip1")}</p>
            <p className="text-body text-ink-2">{t("noStudentsTip2")}</p>
          </div>
        )}
        {here.length > shown && (
          <button type="button" onClick={() => setShown(shown + PIECE)} className={addLink} data-testid="students-more">
            {ts("more", { n: here.length - shown })}
          </button>
        )}
      </section>
      {left.length > 0 && (
        <section data-testid="students-left">
          <h2 className="text-body-strong text-ink">{t("leftTitle")}</h2>
          <ul className="group/list lines" data-all={!only || undefined}>{left.map(row)}</ul>
        </section>
      )}
      {open && (
        <StudentCard key={open.row.enrollment_id} enrollment={open.row.enrollment_id} name={open.row.student.child_first_name ?? ""} row={open.row} batch={open.batch} beside onClose={() => setOpenId(null)} />
      )}
    </>
  );
}
