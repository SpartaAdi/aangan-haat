"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PlainScreen, quietLink } from "./PlainScreen";

/** A cloud with a line through it (Lucide "cloud-off", ISC licence), written out here. */
const CLOUD_OFF = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78M2 2l20 20" />
  </svg>
);

const ONCE = "aangan.freshLoad.v1";

/**
 * Is this phone's copy older than the live one? A button the server no longer knows: yes. A file that didn't come: only
 * if the server says it is gone. A weak network, or leaving the page while a small file is still on its way (iPhone
 * stops it), looks the same from here, and a fresh load would then swallow the tap that is leaving.
 */
export async function isOldCopy(e: unknown): Promise<boolean> {
  if (!(e instanceof Error)) return false;
  if (e.name === "UnrecognizedActionError") return true;
  const file = (e as { request?: unknown }).request;
  if (e.name !== "ChunkLoadError" || typeof file !== "string") return false;
  return fetch(file, { method: "HEAD", cache: "no-store" }).then((r) => r.status === 404, () => false);
}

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
  const [old, setOld] = useState(false);
  useEffect(() => {
    let here = true;
    void isOldCopy(error).then((is) => {
      if (!here || !is) return;
      setOld(true);
      if (mayLoadAfresh()) window.location.reload();
    });
    return () => void (here = false);
  }, [error]);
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
