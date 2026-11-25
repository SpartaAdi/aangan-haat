"use client";

import { Download, Share, SquarePlus, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { getAnalytics } from "@/lib/adapters/analytics";
import dynamic from "next/dynamic";

// The sheet (Vaul) only loads when an iPhone user taps Install.
const BottomSheet = dynamic(() => import("./BottomSheet").then((m) => m.BottomSheet), { ssr: false });

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "hidden" | "android" | "ios" | "installed";

const noopSubscribe = () => () => {};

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
 * Install prompt — Android/Chrome uses the native prompt; iPhone Safari gets 3 simple steps.
 * Hidden when already installed or when the browser can't install.
 */
export function InstallPrompt() {
  const t = useTranslations("install");
  // What the browser can do, read once on the client (server render = nothing shown).
  const platform = useSyncExternalStore(
    noopSubscribe,
    (): Mode => (isStandalone() ? "installed" : isIosSafari() ? "ios" : "hidden"),
    (): Mode => "hidden",
  );
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalledNow(true);
      getAnalytics().track("app_installed");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mode: Mode =
    installedNow || platform === "installed" ? "installed" : dismissed ? "hidden" : deferred ? "android" : platform;

  if (mode === "hidden") return null;

  if (mode === "installed") {
    return (
      <p className="flex items-center justify-center gap-2 text-small text-success">
        <Check className="size-4" aria-hidden />
        {t("installed")}
      </p>
    );
  }

  return (
    <div>
      <Button
        onClick={async () => {
          if (mode === "android" && deferred) {
            await deferred.prompt();
            const { outcome } = await deferred.userChoice;
            getAnalytics().track("install_prompt", { outcome });
            setDeferred(null);
            if (outcome === "dismissed") setDismissed(true);
          } else {
            setSheetMounted(true);
            setSheetOpen(true);
          }
        }}
      >
        <Download aria-hidden />
        {t("button")}
      </Button>
      <p className="mt-2 text-center text-small text-ink-3">{t("reassure")}</p>

      {sheetMounted && (
      <BottomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={t("iosTitle")}
        footer={<Button onClick={() => setSheetOpen(false)}>{t("iosDone")}</Button>}
      >
        <ol className="space-y-4">
          {[
            { icon: <Share aria-hidden />, text: t("iosStep1") },
            { icon: <SquarePlus aria-hidden />, text: t("iosStep2") },
            { icon: <Check aria-hidden />, text: t("iosStep3") },
          ].map((s, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-chip bg-brand-tint text-brand [&_svg]:size-5">
                {s.icon}
              </span>
              <span className="pt-2 text-body text-ink">{s.text}</span>
            </li>
          ))}
        </ol>
      </BottomSheet>
      )}
    </div>
  );
}
