"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { normalizeIndianMobile, waLink } from "@/lib/rules/links";
import { screenName } from "@/lib/screen-name";
import { PlainScreen, quietLink } from "./PlainScreen";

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

/**
 * R1 · what a person sees when a screen breaks: what happened, "Try again" (a fresh, full load of the same address),
 * and "I'm stuck", a WhatsApp message with the screen's fixed name. Never the error's own words, an id or an address.
 */
export function ErrorScreen({ error }: { error: unknown }) {
  const t = useTranslations("problemScreen");
  const old = isOldFile(error);
  useEffect(() => {
    if (old && navigator.onLine && mayLoadAfresh()) window.location.reload();
  }, [old]);
  const stuck = () => waLink(normalizeIndianMobile(process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? ""), t("message", { screen: screenName(window.location.pathname) }));
  return (
    <PlainScreen icon={<CloudOff />} title={t(old ? "newTitle" : "title")} body={t(old ? "newBody" : "body")} testId="error-screen">
      <Button onClick={() => window.location.reload()} data-testid="error-retry">
        {t(old ? "newButton" : "retry")}
      </Button>
      {/* The address is made at the tap: the server never knows which screen broke. */}
      <a href="https://wa.me/" onClick={(e) => (e.currentTarget.href = stuck())} target="_blank" rel="noopener noreferrer" className={quietLink} data-help data-testid="error-stuck">
        {t("stuck")}
      </a>
    </PlainScreen>
  );
}
