"use client";

import { useState } from "react";
import { adminClaimLink, adminContact, type MessageResult } from "./concierge-actions";

export type MessageStrings = {
  working: string;
  copy: string;
  copied: string;
  openWhatsapp: string;
  popupBlocked: string;
  openHere: string;
  logged: string;
  /** "Link ready (until {date}). The message:" — {date} filled in here. */
  ready?: string;
};

type Target = { kind: "claim"; id: string } | { kind: "help_request" | "grievance" | "host" | "page_ready"; id: string };

const run = (t: Target): Promise<MessageResult> => (t.kind === "claim" ? adminClaimLink(t.id) : adminContact(t.kind, t.id));
const dateText = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

/**
 * One click: the server builds the pre-filled message in the person's language (and, for a claim,
 * a new single-use link) and writes "phone opened" to the audit log; WhatsApp opens in a new tab.
 * The message stays on screen with Copy (CLAUDE.md rule 3: Copy + Share on every message).
 */
export function MessageButton({ target, label, strings, variant = "primary" }: { target: Target; label: string; strings: MessageStrings; variant?: "primary" | "secondary" }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<MessageResult | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [copied, setCopied] = useState(false);

  const go = async () => {
    setBusy(true);
    setCopied(false);
    setBlocked(false);
    // Open the tab inside the click (browsers block tabs opened after an await).
    const tab = window.open("about:blank", "_blank");
    const r = await run(target).catch((): MessageResult => ({ ok: false, problem: "failed", message: "Something went wrong. Reload the page and try again." }));
    setBusy(false);
    setRes(r);
    if (!r.ok || !r.whatsapp) {
      tab?.close();
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = r.whatsapp;
    } else setBlocked(true);
  };

  const copy = async () => {
    if (!res?.ok) return;
    try {
      await navigator.clipboard.writeText(res.text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const base = "pressable inline-flex min-h-11 items-center justify-center rounded-card px-4 text-body font-semibold disabled:opacity-60";
  const look = variant === "primary" ? "bg-whatsapp text-white" : "border-[1.5px] border-line bg-surface text-ink";

  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={busy} className={`${base} ${look}`}>
        {busy ? strings.working : label}
      </button>
      <p className="text-micro text-ink-3">{strings.logged}</p>
      {res && !res.ok && (
        <p role="alert" className="text-small text-danger">
          {res.message}
        </p>
      )}
      {res?.ok && (
        <div className="space-y-2 rounded-card border border-line bg-bg p-3" data-testid="wa-message">
          {strings.ready && res.until && <p className="text-small font-semibold text-ink">{strings.ready.replace("{date}", dateText(res.until))}</p>}
          <p className="whitespace-pre-wrap break-words text-small text-ink">{res.text}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className={`${base} border-[1.5px] border-line bg-surface text-ink`}>
              {copied ? strings.copied : strings.copy}
            </button>
            {res.whatsapp && (
              <a href={res.whatsapp} target="_blank" rel="noopener noreferrer" className={`${base} bg-whatsapp text-white`} data-testid="wa-link">
                {strings.openWhatsapp}
              </a>
            )}
          </div>
          {blocked && <p className="text-small text-ink-2">{strings.popupBlocked} <a className="text-brand underline" href={res.whatsapp ?? "#"} target="_blank" rel="noopener noreferrer">{strings.openHere}</a></p>}
        </div>
      )}
    </div>
  );
}
