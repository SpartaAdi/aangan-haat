"use client";

import { Download, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getAnalytics } from "@/lib/adapters/analytics";
import dynamic from "next/dynamic";

// The sheet (Vaul) only loads when an iPhone user taps Install. Shared with the S8 alerts card.
const IosInstallSheet = dynamic(() => import("./alerts/IosInstallSheet").then((m) => m.IosInstallSheet), { ssr: false });

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "hidden" | "android" | "ios" | "installed";

const noopSubscribe = () => () => {};

/** S9c V-4: "Not now" is remembered on this phone; the card never comes back. */
const DISMISS_KEY = "aangan.installCardHidden.v1";
function wasDismissed(): boolean {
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
 * Install card (S9c V-4/H-7: quiet, not a big button) — Android/Chrome uses the native prompt; iPhone Safari gets
 * 3 simple steps. Hidden when installed, when the browser can't install, or once "Not now" was tapped on this phone.
 */
export function InstallPrompt({ className }: { className?: string }) {
  const t = useTranslations("install");
  // What the browser can do, read once on the client (server render = nothing shown).
  const platform = useSyncExternalStore(
    noopSubscribe,
    (): Mode => (isStandalone() ? "installed" : wasDismissed() ? "hidden" : isIosSafari() ? "ios" : "hidden"),
    (): Mode => "hidden",
  );
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [gone, setGone] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setGone(true);
      getAnalytics().track("app_installed");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mode: Mode = gone || platform === "installed" || wasDismissedSafe() ? "hidden" : deferred ? "android" : platform;
  if (mode !== "android" && mode !== "ios") return null;

  const notNow = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode: hidden for this visit only */
    }
    setGone(true);
  };

  return (
    <div className={`flex items-start gap-3 rounded-card border border-line bg-surface p-3.5 ${className ?? ""}`} data-testid="install-card">
      <Download className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className="pressable -my-2 inline-flex min-h-11 items-center text-left text-body font-semibold text-brand underline underline-offset-4"
          data-testid="install-open"
          onClick={async () => {
            if (mode === "android" && deferred) {
              await deferred.prompt();
              const { outcome } = await deferred.userChoice;
              getAnalytics().track("install_prompt", { outcome });
              setDeferred(null);
              if (outcome === "dismissed") setGone(true);
            } else {
              setSheetMounted(true);
              setSheetOpen(true);
            }
          }}
        >
          {t("cardTitle")}
        </button>
        <p className="text-small text-ink-2">{t("reassure")}</p>
      </div>
      <button type="button" onClick={notNow} aria-label={t("notNowLabel")} className="pressable -m-1.5 grid size-11 shrink-0 place-items-center rounded-pill text-ink-3" data-testid="install-not-now">
        <X className="size-5" aria-hidden />
      </button>
      {sheetMounted && <IosInstallSheet open={sheetOpen} onOpenChange={setSheetOpen} />}
    </div>
  );
}

/** Read during render only on the client (useSyncExternalStore already gated the server render). */
function wasDismissedSafe(): boolean {
  return typeof window !== "undefined" && wasDismissed();
}
