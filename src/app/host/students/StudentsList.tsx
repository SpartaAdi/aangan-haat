"use client";

import { Search, UserPlus, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { findStudents } from "./find";
import { StudentRow, useFreshList, type RosterBatch, type StudentItem } from "./StudentRow";

// The card (a sheet) loads on the first tap on a name.
const StudentSheet = dynamic(() => import("../batches/[id]/StudentSheet").then((m) => m.StudentSheet), { ssr: false });

/** The find box shows from this many students; a shorter list is read faster than it is searched. */
const FIND_FROM = 9;
/** 150 names load in pieces, so a long list opens as fast as a short one. */
const PIECE = 40;

const addLink = "pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand";

/**
 * R2a · everyone in one list. The strips (one per batch) come ready from the server; here is only what answers at once:
 * the find box, the batch chips, the pieces. The chosen batch stands in the address (?b=), so Back returns to it.
 */
export function StudentsList({ batches, items, strips, start, locale, discounts }: { batches: RosterBatch[]; items: StudentItem[]; strips: Record<string, ReactNode>; start: string | null; locale: Locale; discounts: boolean }) {
  const t = useTranslations("roster");
  const ts = useTranslations("students");
  const [picked, setPicked] = useState(start);
  const [asked, setAsked] = useState("");
  const [shown, setShown] = useState(PIECE);
  const [openId, setOpenId] = useState<string | null>(null);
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
  const row = (i: StudentItem) => (
    <StudentRow key={i.row.enrollment_id} facts={i.facts} byParent={!!q && !i.row.student.child_first_name?.toLowerCase().includes(q)} onOpen={() => setOpenId(i.row.enrollment_id)} />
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
        {here.length > 0 ? (
          <ul className="group/list lines" data-all={!only || undefined} data-testid="students">
            {here.slice(0, shown).map(row)}
          </ul>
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
        <StudentSheet key={open.row.enrollment_id} open onOpenChange={(o) => !o && setOpenId(null)} row={open.row} batch={open.batch} locale={locale} discounts={discounts} />
      )}
    </>
  );
}
