"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { PlainScreen, quietLink } from "./PlainScreen";

/** A cloud with a line through it (Lucide "cloud-off", ISC licence), written out here. */
const CLOUD_OFF = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78M2 2l20 20" />
  </svg>
);

const ONCE = "aangan.freshLoad.v1";

/** A file of the version this phone opened is gone, because a newer Aangan is out. A fresh load brings the new one. */
export const isOldFile = (e: unknown) => e instanceof Error && (["ChunkLoadError", "UnrecognizedActionError"].includes(e.name) || /Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i.test(e.message));

/** true = this is the first time in a minute, so a fresh load can't go round in circles. */
export function mayLoadAfresh(now = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(ONCE) ?? 0);
    sessionStorage.setItem(ONCE, String(now));
    return now - last > 60_000;
  } catch {
    return false; // private mode: she taps Try again herself
  }
}

/** Aangan's own help number, built in at deploy; the last ten digits are the mobile. */
const HELP = (process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? "").replace(/\D/g, "").slice(-10);

/**
 * R1 · what a person sees when a screen breaks: what happened, "Try again" (a fresh, full load of the same address),
 * and "I'm stuck", a WhatsApp message with the screen's fixed name. Never the error's own words, an id or an address.
 * Every page carries this screen from its first load (a broken connection can't fetch it later), so it imports nothing:
 * no icon set, no Button, no link builder.
 */
export function ErrorScreen({ error }: { error: unknown }) {
  const t = useTranslations("problemScreen");
  const old = isOldFile(error);
  useEffect(() => {
    if (old && navigator.onLine && mayLoadAfresh()) window.location.reload();
  }, [old]);
  const stuck = () => `https://wa.me/${HELP && `91${HELP}`}?text=${encodeURIComponent(t("message", { screen: document.documentElement.dataset.screen ?? "other" }))}`;
  return (
    <PlainScreen icon={CLOUD_OFF} title={t(old ? "newTitle" : "title")} body={t(old ? "newBody" : "body")} testId="error-screen">
      <button type="button" onClick={() => window.location.reload()} className="pressable min-h-13 w-full rounded-card bg-brand px-5 text-body font-semibold text-white active:bg-brand-press" data-testid="error-retry">
        {t(old ? "newButton" : "retry")}
      </button>
      {/* The address is made at the tap: the server never knows which screen broke. */}
      <a href="https://wa.me/" onClick={(e) => (e.currentTarget.href = stuck())} target="_blank" rel="noopener noreferrer" className={quietLink} data-help data-testid="error-stuck">
        {t("stuck")}
      </a>
    </PlainScreen>
  );
}
