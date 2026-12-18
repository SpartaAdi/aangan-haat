"use client";

import { CircleCheck, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { Chip } from "@/components/aangan/Chip";
import { Button } from "@/components/ui/button";
import { askForHelp, raiseComplaint } from "./actions";

const field =
  "mt-2 min-h-24 w-full rounded-chip border-[1.5px] border-ink-3/30 bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger";

const KINDS = ["make_page", "fix_details", "other"] as const;
const CATEGORIES = ["listing", "payment", "safety", "privacy", "app", "other"] as const;

/** "Ask Aangan for help": three chips + optional note. One tap to pick, one to send. */
export function AskForm() {
  const t = useTranslations("support");
  const id = useId();
  const [kind, setKind] = useState<(typeof KINDS)[number] | null>(null);
  // Uncontrolled: text typed before the page finishes loading (slow phones) is never wiped.
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "too_many" | "failed">("idle");

  const send = async () => {
    if (!kind) return;
    setBusy(true);
    const r = await askForHelp(kind, noteRef.current?.value ?? "").catch(() => ({ ok: false as const, problem: "failed" as const }));
    setBusy(false);
    if (r.ok) {
      setState("sent");
      setKind(null);
      if (noteRef.current) noteRef.current.value = "";
    } else setState(r.problem);
  };

  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="text-body font-semibold text-ink">{t("pickKind")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Chip key={k} selected={kind === k} onSelectedChange={() => { setKind(k); setState("idle"); }}>
              {t(`kind.${k}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-n`} className="block text-body font-semibold text-ink">{t("note")}</label>
        <textarea id={`${id}-n`} ref={noteRef} name="note" defaultValue="" maxLength={500} className={field} />
      </div>
      <Button onClick={send} disabled={!kind || busy} data-testid="ask-send">
        {busy ? t("sending") : t("send")}
      </Button>
      {state === "sent" && (
        <p role="status" className="pop-in flex items-center gap-2 text-body font-semibold text-success-ink">
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          {t("sent")}
        </p>
      )}
      {(state === "too_many" || state === "failed") && (
        <p role="alert" className="text-body text-danger">{state === "too_many" ? t("tooMany") : t("failed")}</p>
      )}
    </div>
  );
}

/** "Raise a complaint": text + optional category → reference number + "We reply within 24 hours". */
const EXAMPLES = ["noShow", "notAsListed", "fee", "app"] as const;
const MAX_COMPLAINT = 1000;

export function ComplaintForm() {
  const t = useTranslations("support");
  const id = useId();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | null>(null);
  // Uncontrolled (see AskForm).
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Length of the box, so a tap-to-add sentence can't push it past maxLength (script edits skip that limit).
  const [len, setLen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const [problem, setProblem] = useState<"too_many" | "short" | "failed" | null>(null);

  const send = async () => {
    setBusy(true);
    setProblem(null);
    const r = await raiseComplaint(category ?? "", bodyRef.current?.value ?? "").catch(() => ({ ok: false as const, problem: "failed" as const }));
    setBusy(false);
    if (!r.ok) return setProblem(r.problem);
    setRef(r.ref);
    setCategory(null);
  };

  if (ref) {
    return (
      <div role="status" className="pop-in space-y-2 rounded-card bg-success/10 p-4" data-testid="complaint-sent">
        <p className="flex items-center gap-2 font-display text-h2 text-success-ink">
          <CircleCheck className="size-6 shrink-0" aria-hidden />
          {t("sentTitle")}
        </p>
        <p className="text-body font-semibold text-ink" data-testid="complaint-ref">{t("ref", { ref })}</p>
        <p className="text-body text-ink-2">{t("promise")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${id}-b`} className="block text-body font-semibold text-ink">{t("complaintLabel")}</label>
        <textarea
          id={`${id}-b`}
          ref={bodyRef}
          name="complaint"
          defaultValue=""
          onChange={(e) => {
            setLen(e.target.value.length);
            setProblem(null);
          }}
          maxLength={MAX_COMPLAINT}
          placeholder={t("complaintPlaceholder")}
          aria-invalid={problem === "short" || undefined}
          className={field}
        />
        {/* Tap-to-start sentences: a blank box is a dead end (DESIGN §8, S7b audit). Tapping adds the line; the
            person still edits it before sending. */}
        <p className="mt-2 text-small text-ink-3">{t("examplesLabel")}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {EXAMPLES.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                const el = bodyRef.current;
                if (!el) return;
                const line = t(`example.${k}`);
                const next = el.value.trim() ? `${el.value.trim()} ${line}` : line;
                if (next.length > MAX_COMPLAINT) return;
                el.value = next;
                setLen(next.length);
                setProblem(null);
                el.focus();
              }}
              disabled={len + t(`example.${k}`).length + 1 > MAX_COMPLAINT}
              className="pressable min-h-11 rounded-chip border-[1.5px] border-line bg-surface px-3 py-2 text-left text-small text-ink-2 disabled:opacity-50"
              data-testid={`complaint-example-${k}`}
            >
              <Plus className="me-1 inline size-4 align-[-2px]" aria-hidden />
              {t(`example.${k}`)}
            </button>
          ))}
        </div>
      </div>
      <fieldset>
        <legend className="text-body font-semibold text-ink">{t("categoryLabel")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={category === c} onSelectedChange={(on) => setCategory(on ? c : null)}>
              {t(`category.${c}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Button onClick={send} disabled={busy} data-testid="complaint-send">
        {busy ? t("sending") : t("complaintSend")}
      </Button>
      {problem && (
        <p role="alert" className="text-body text-danger">
          {problem === "short" ? t("complaintShort") : problem === "too_many" ? t("tooManyComplaints") : t("failed")}
        </p>
      )}
    </div>
  );
}
