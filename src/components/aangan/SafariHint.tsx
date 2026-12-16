"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

/** S10e Part D: dismissed once = never again on this phone. */
const KEY = "aangan.safariHintHidden.v1";
const noop = () => () => {};

function show(): boolean {
  try {
    if (window.localStorage.getItem(KEY) === "1") return false;
  } catch {
    /* private mode: still show; dismiss then only lasts for this visit */
  }
  const n = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || n.standalone === true) return false;
  const ua = n.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (n.platform === "MacIntel" && n.maxTouchPoints > 1);
  return ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

/**
 * S10e Part D (PICK-LIST 5.6): on iPhone, a link from WhatsApp opens in Safari even when Aangan is on the Home Screen.
 * One quiet, dismissible line on invite, class and claim links. Never on Android, never inside the installed app.
 */
export function SafariHint({ className }: { className?: string }) {
  const t = useTranslations("safariHint");
  const visible = useSyncExternalStore(noop, show, () => false);
  const [gone, setGone] = useState(false);
  if (!visible || gone) return null;
  const hide = () => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
    setGone(true);
  };
  return (
    <p
      role="note"
      data-testid="safari-hint"
      className={`flex items-start gap-2 rounded-card bg-surface px-3 py-2 text-small text-ink-2 shadow-card ${className ?? ""}`}
    >
      <span className="min-w-0 flex-1 break-words py-1.5">{t("line")}</span>
      <button type="button" onClick={hide} aria-label={t("hide")} className="pressable -my-0.5 -mr-1 grid size-11 shrink-0 place-items-center text-ink-3" data-testid="safari-hint-hide">
        <X className="size-5" aria-hidden />
      </button>
    </p>
  );
}
