"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { getAnalytics } from "@/lib/adapters/analytics";
import { claim, mayAsk, notNow } from "@/lib/prompts/queue";
import { AskCard, askNo, askYes } from "./prompts/AskCard";

// The sheet (Vaul) only loads when an iPhone user taps Install. Shared with the S8 alerts card.
const IosInstallSheet = dynamic(() => import("./alerts/IosInstallSheet").then((m) => m.IosInstallSheet), { ssr: false });

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "hidden" | "android" | "ios";

/** S9c V-4: whoever closed the old card "for good" is not asked again (R1 keeps that promise). */
const DISMISS_KEY = "aangan.installCardHidden.v1";
function closedForGood(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Chrome/Firefox/Edge on iOS can't add to home screen the same way; only Safari can.
  return ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

/**
 * "Put Aangan on your home screen" — Android/Chrome uses the phone's own prompt; iPhone Safari gets 3 simple steps.
 * R1: from the third day someone opens the app, only when nothing else asked in this visit; "Not now" = 30 days,
 * twice at most. Never when installed or when the browser can't.
 */
export function InstallPrompt({ className, onSettled }: { className?: string; /** false = it won't ask now, so the next card in line may. */ onSettled?: (shown: boolean) => void }) {
  const t = useTranslations("install");
  const [mode, setMode] = useState<Mode>("hidden");
  const [sheet, setSheet] = useState<boolean | null>(null); // null = never opened: sheet code not loaded yet
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const show = (m: Mode) => {
      if (isStandalone() || closedForGood() || !claim("install")) return false;
      setMode(m);
      getAnalytics().track("prompt_shown", { prompt: "install", answer: "shown" });
      return true;
    };
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred.current = e as BeforeInstallPromptEvent;
      show("android");
    };
    const onInstalled = () => {
      setMode("hidden");
      getAnalytics().track("app_installed");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const id = requestAnimationFrame(() => onSettled?.(isIosSafari() && mayAsk("install") && show("ios")));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [onSettled]);

  if (mode === "hidden") return null;

  const answer = (a: "yes" | "not_now") => getAnalytics().track("prompt_shown", { prompt: "install", answer: a });
  const later = () => {
    notNow("install");
    answer("not_now");
    setMode("hidden");
  };
  const yes = async () => {
    answer("yes");
    if (mode === "android" && deferred.current) {
      await deferred.current.prompt();
      const { outcome } = await deferred.current.userChoice;
      getAnalytics().track("install_prompt", { outcome });
      deferred.current = null;
      if (outcome === "dismissed") notNow("install");
      setMode("hidden");
    } else setSheet(true);
  };

  return (
    <AskCard
      className={className}
      data-testid="install-card"
      // Drawn here: the only icon host Today's own script would need (its other icons come ready from the server).
      icon={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect width="14" height="20" x="5" y="2" rx="2" />
          <path d="M12 18h.01" />
        </svg>
      }
      title={t("cardTitle")}
      note={t("reassure")}
    >
      <button type="button" className={askYes} data-testid="install-open" onClick={() => void yes()}>
        {t(mode === "ios" ? "cardHow" : "cardAdd")}
      </button>
      <button type="button" onClick={later} className={askNo} data-testid="install-not-now">
        {t("notNow")}
      </button>
      {sheet !== null && (
        <IosInstallSheet
          open={sheet}
          onOpenChange={(open) => {
            setSheet(open);
            // They saw the steps: rest for a month, but it doesn't count as "Not now".
            if (!open) notNow("install", false);
          }}
        />
      )}
    </AskCard>
  );
}
