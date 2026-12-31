"use client";

import { DateField } from "@/components/aangan/DateField";
import { ClipboardPaste, Contact, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheetLazy";
import { addDays } from "@/lib/attendance/rules";
import { useDeferredValue, useId, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { AGE_BANDS, type AgeBand } from "@/lib/roster/batch-name";
import { previewPaste, rowsToAdd, type AddRow, type Existing, type PreviewRow } from "@/lib/roster/paste";
import { CHILD_NAME_MAX, mobileFrom, NAME_MAX, nameOk, showPhone } from "@/lib/roster/phone";
import { notify } from "@/lib/toast";
import { useEarlyWords } from "@/lib/use-early-words";
import { cn } from "@/lib/utils";
import { addStudents } from "../../actions";
import type { RosterBatch } from "../RosterView";

// Only the over-capacity question is a sheet (no typing in it); it loads when needed.

type Tab = "paste" | "contacts" | "one";
type ContactsApi = { select: (props: string[], opts: { multiple: boolean }) => Promise<Array<{ name?: string[]; tel?: string[] }>> };

const noop = () => () => {};
/** Contact Picker API: feature detection only (Android Chrome has it; iPhone Safari doesn't by default). No UA sniffing. */
const hasContacts = () => typeof navigator !== "undefined" && "contacts" in navigator && typeof window !== "undefined" && "ContactsManager" in window;

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/**
 * Add students — its own screen (Aditya, 4 Dec: in a sheet the iPhone keyboard made typing, the sheet and
 * scrolling jumpy). Paste / contacts (where the phone has it) / one by one, with a live seats counter.
 */
export function AddStudents({ batch, known, today }: { batch: RosterBatch; known: Existing[]; /** India date */ today: string }) {
  const t = useTranslations("roster");
  const router = useRouter();
  const ids = useId();
  const contacts = useSyncExternalStore(noop, hasContacts, () => false);
  const [tab, setTab] = useState<Tab>("paste");
  const [text, setText] = useState("");
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [one, setOne] = useState<{ name: string; phone: string; child: string; age: AgeBand | "" }>({ name: "", phone: "", child: "", age: "" });
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState<{ rows: AddRow[]; live: number; capacity: number } | null>(null);
  const [pending, start] = useTransition();
  // S6c (Aditya, 10 Dec): joined last week, added this week → the classes already held can be marked.
  // R5b: null = today, so that a screen left open overnight doesn't add her since yesterday (on the 1st: with a fee for the month before).
  const [picked, setJoined] = useState<string | null>(null);
  const joined = picked ?? today;
  const earliest = addDays(today, -60);
  const joinedOk = joined >= earliest && joined <= today;
  const adults = batch.age_band === "adults";
  const boxes = useEarlyWords<HTMLDivElement>((typed) => {
    setText(typed("paste") ?? "");
    const day = typed("joined");
    setJoined(day && day !== today ? day : null);
  });

  // Typing stays instant; the preview catches up a moment later on a slow phone.
  const pasted = useDeferredValue(text);
  const preview = useMemo(() => previewPaste(pasted, known), [pasted, known]);
  const groups = useMemo(() => {
    const by = (k: PreviewRow["kind"]) => preview.rows.filter((r) => r.kind === k);
    return { ready: by("new"), second: by("second_child"), known: by("known"), dupes: by("duplicate"), invalid: by("invalid") };
  }, [preview]);
  const toAdd = rowsToAdd(preview.rows, skip);
  const back = () => {
    router.push(`/host/batches/${batch.id}`);
    router.refresh();
  };
  // Seats counter (Aditya, 4 Dec): seats left now, and after the students on this screen are added.
  const seatsNow = Math.max(batch.capacity - batch.live, 0);
  const adding = tab === "one" ? (mobileFrom(one.phone).ok ? 1 : 0) : toAdd.length;
  const after = batch.capacity - batch.live - adding;

  const send = (rows: AddRow[], allowOver: boolean, after: () => void) =>
    start(async () => {
      setProblem(null);
      if (!joinedOk) return setProblem(t("joinedRange"));
      const r = await addStudents(batch.id, rows, allowOver, joined === today ? null : joined).catch(() => ({ ok: false, problem: "failed" }) as const); // no internet: every typed name stays
      if (!r.ok) {
        if (r.problem === "over") return setOver({ rows, live: r.live, capacity: r.capacity });
        return setProblem(t(`addProblem.${r.problem === "cap" || r.problem === "daily" || r.problem === "invalid" ? r.problem : "failed"}`));
      }
      setOver(null);
      void notify(t("added", { n: r.added }));
      after();
      router.refresh();
    });

  const addPasted = () => {
    if (!toAdd.length || preview.tooMany) return;
    send(toAdd, false, back);
  };

  const addOne = () => {
    const name = one.name.trim();
    const child = one.child.trim();
    const m = mobileFrom(one.phone);
    if (!nameOk(name)) return setProblem(t("needName"));
    if (!m.ok) return setProblem(t("needPhone"));
    if (child && (!nameOk(child, CHILD_NAME_MAX) || /\d/.test(child))) return setProblem(t("badChild"));
    if (!one.age) return setProblem(t("needAge"));
    const row: AddRow = { phone: m.phone, parent_name: name, age_band: one.age };
    if (child && !adults) row.child_first_name = child;
    send([row], false, back);
  };

  const pasteClipboard = async () => {
    try {
      const s = await navigator.clipboard.readText();
      if (s) setText((cur) => (cur.trim() ? `${cur.trim()}\n${s}` : s));
    } catch {
      // Permission refused: she can long-press the box and paste.
    }
  };

  const pickContacts = async () => {
    try {
      const api = (navigator as Navigator & { contacts: ContactsApi }).contacts;
      const picked = await api.select(["name", "tel"], { multiple: true });
      const lines = picked.flatMap((c) => (c.tel?.[0] ? [`${(c.name?.[0] ?? "").trim()} ${c.tel[0]}`.trim()] : []));
      if (lines.length) {
        setText((cur) => [cur.trim(), ...lines].filter(Boolean).join("\n"));
        setTab("paste");
      }
    } catch {
      // Cancelled.
    }
  };

  const toggle = (line: number) =>
    setSkip((cur) => {
      const next = new Set(cur);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });

  const section = (title: string, rows: PreviewRow[], tone: string, testId: string, optional = false) =>
    rows.length > 0 && (
      <section className="space-y-1.5" data-testid={testId}>
        <h3 className={cn("text-small font-semibold", tone)}>{title}</h3>
        <ul className="space-y-1.5">
          {rows.map((r) => {
            const note =
              r.kind === "invalid"
                ? t(`reason.${r.reason}`)
                : r.kind === "duplicate"
                  ? r.of === "line" ? t("dupLine", { line: r.ofLine ?? 0 }) : t("dupBatch")
                  : r.kind === "second_child"
                    ? r.sameAs ? t("sameAs", { name: r.sameAs }) : t("sameAsLine")
                    : r.kind === "known"
                      ? r.knownAs ? t("knownAs", { name: r.knownAs }) : null
                      : null;
            const main = r.kind === "invalid" ? r.text : [r.name, showPhone(r.phone)].filter(Boolean).join(" · ");
            const kept = !skip.has(r.line);
            return (
              <li key={r.line} className="flex items-start gap-3 rounded-chip border border-line bg-surface px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-body text-ink">{main}</p>
                  <p className="text-small text-ink-3">
                    {t("lineN", { n: r.line })}
                    {note ? ` · ${note}` : ""}
                  </p>
                </div>
                {optional && (
                  <button type="button" aria-pressed={kept} onClick={() => toggle(r.line)} className={cn(chip(kept), "min-h-10 shrink-0 px-2.5 text-small")}>
                    {kept ? t("keep") : t("skip")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );

  const tabs: Tab[] = contacts ? ["paste", "contacts", "one"] : ["paste", "one"];

  return (
    <>
      <div ref={boxes} className="space-y-4 pb-44">
        <p className="mb-4 flex gap-2 rounded-card bg-brand-tint p-3 text-small font-medium text-brand" data-testid="consent-note">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("consentNote")}
        </p>
        <div role="tablist" className="mb-4 grid gap-1 rounded-card bg-sand p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              data-testid={`tab-${k}`}
              onClick={() => {
                setTab(k);
                setProblem(null);
              }}
              className={cn("pressable min-h-11 rounded-chip px-2 text-small font-semibold", tab === k ? "bg-surface text-ink shadow-card" : "text-ink-2")}
            >
              {k === "paste" ? t("tabPaste") : k === "contacts" ? t("tabContacts") : t("tabOne")}
            </button>
          ))}
        </div>

        {tab === "paste" && (
          <div className="space-y-4">
            <div>
              <label htmlFor={`${ids}-paste`} className="mb-1 block text-body font-semibold text-ink">{t("pasteLabel")}</label>
              <textarea
                id={`${ids}-paste`}
                name="paste"
                data-testid="paste-box"
                rows={8}
                value={text}
                autoComplete="off"
                onChange={(e) => {
                  setText(e.target.value);
                  setSkip(new Set());
                  setProblem(null);
                }}
                className={cn(input, "py-3 font-mono text-body")}
              />
              <p className="mt-1 text-small text-ink-3">{t("pasteHint")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={pasteClipboard} className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-brand-tint px-3 text-small font-semibold text-brand">
                  <ClipboardPaste className="size-4" aria-hidden />
                  {t("pasteFromClipboard")}
                </button>
                {text && (
                  <button type="button" onClick={() => setText("")} className="pressable inline-flex min-h-11 items-center px-3 text-small font-semibold text-ink-2 underline">
                    {t("pasteClear")}
                  </button>
                )}
              </div>
            </div>
            {preview.tooMany && (
              <p role="alert" className="text-body font-semibold text-danger">
                {t("tooMany")}
              </p>
            )}
            <div className="space-y-4" aria-live="polite">
              {section(t("ready", { n: groups.ready.length }), groups.ready, "text-success-ink", "preview-ready")}
              {section(t("secondChild", { n: groups.second.length }), groups.second, "text-ink", "preview-second", true)}
              {section(t("known", { n: groups.known.length }), groups.known, "text-ink", "preview-known", true)}
              {section(t("duplicates", { n: groups.dupes.length }), groups.dupes, "text-warn-ink", "preview-duplicates")}
              {section(t("invalid", { n: groups.invalid.length }), groups.invalid, "text-danger", "preview-invalid")}
            </div>
          </div>
        )}

        {tab === "contacts" && (
          <div className="space-y-3">
            <p className="text-body text-ink-2">{t("contactsHint")}</p>
            <Button type="button" variant="secondary" onClick={pickContacts} data-testid="pick-contacts">
              <Contact aria-hidden />
              {t("pickContacts")}
            </Button>
          </div>
        )}

        {tab === "one" && (
          <div className="space-y-4">
            <div>
              <label htmlFor={`${ids}-pn`} className="mb-1 block text-body font-semibold text-ink">{adults ? t("adultName") : t("parentName")}</label>
              <input id={`${ids}-pn`} data-testid="one-name" value={one.name} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setOne({ ...one, name: e.target.value })} className={input} />
            </div>
            <div>
              <label htmlFor={`${ids}-ph`} className="mb-1 block text-body font-semibold text-ink">{adults ? t("adultPhone") : t("parentPhone")}</label>
              <input id={`${ids}-ph`} data-testid="one-phone" type="tel" inputMode="tel" autoComplete="off" value={one.phone} maxLength={16} onChange={(e) => setOne({ ...one, phone: e.target.value })} className={input} />
            </div>
            {!adults && (
              <div>
                <label htmlFor={`${ids}-cn`} className="mb-1 block text-body font-semibold text-ink">{t("childName")}</label>
                <input id={`${ids}-cn`} data-testid="one-child" value={one.child} maxLength={CHILD_NAME_MAX} autoComplete="off" onChange={(e) => setOne({ ...one, child: e.target.value })} className={input} />
                <p className="mt-1 text-small text-ink-2" data-testid="child-blank">{t("childBlank")}</p>
                <p className="text-small text-ink-3">{t("childHint")}</p>
              </div>
            )}
            <div>
              <p className="mb-2 text-body font-semibold text-ink">{t("ageBand")}</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ageBand")}>
                {AGE_BANDS.map((a) => (
                  <button key={a} type="button" role="radio" aria-checked={one.age === a} onClick={() => setOne({ ...one, age: a })} className={chip(one.age === a)}>
                    {a === "adults" ? t("adults") : a.replace("-", "–")}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        <section className="mt-2 space-y-1.5" data-testid="joined-field">
          <DateField label={t("joinedLabel")} labelClassName="block text-body font-semibold text-ink" value={joined} min={earliest} max={today} required onValue={(v) => setJoined(v || null)} name="joined" data-testid="joined-date" />
          <p className="text-small text-ink-3">{t("joinedHint")}</p>
          {!joinedOk && (
            <p role="alert" className="text-small font-semibold text-warn-ink">
              {t("joinedRange")}
            </p>
          )}
        </section>
      </div>
      <div className="above-host-nav fixed inset-x-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm">
        <div className="mx-auto max-w-lg pb-3">
          <p className="mb-2 text-small font-semibold text-ink-2" aria-live="polite" data-testid="seats-counter">
            {adding === 0
              ? t("seatsNow", { left: seatsNow, live: batch.live, capacity: batch.capacity })
              : after >= 0
                ? t("seatsAfter", { n: adding, after })
                : t("seatsOver", { n: adding, over: -after, capacity: batch.capacity })}
          </p>
          {problem && (
            <p role="alert" className="mb-2 text-body text-danger">
              {problem}
            </p>
          )}
          {tab === "one" ? (
            <Button type="button" onClick={addOne} disabled={pending} aria-busy={pending} data-testid="add-one">
              {t("addOne")}
            </Button>
          ) : (
            <Button type="button" onClick={addPasted} disabled={pending || !toAdd.length || preview.tooMany} aria-busy={pending} data-testid="add-pasted">
              {t("addN", { n: toAdd.length })}
            </Button>
          )}
        </div>
      </div>
      {over && (
      <ConfirmSheet
        open={!!over}
        onOpenChange={(o) => !o && setOver(null)}
        title={t("overTitle")}
        body={over ? t("overBody", { live: over.live, capacity: over.capacity }) : ""}
        confirm={t("overYes")}
        cancel={t("cancel")}
        pending={pending}
        onConfirm={() => over && send(over.rows, true, back)}
      />
      )}
    </>
  );
}
