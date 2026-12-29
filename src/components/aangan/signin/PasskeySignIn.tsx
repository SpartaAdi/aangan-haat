"use client";

import { Fingerprint } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { passkeySignInFinish, passkeySignInStart } from "@/app/signin/actions";
import { Button } from "@/components/ui/button";
import { PASSKEY_HINT_COOKIE, type PasskeyFailure } from "@/lib/auth/passkey";
import { platformPasskeyAvailable, reportPasskeyEvent } from "@/lib/passkey/device";

type Props = {
  /** This browser signed in with a passkey before (ah_pk cookie): show the button straight away, as the main choice. */
  hinted: boolean;
  as: "host" | "resident";
  next: string;
};

type Problem = { line: "failed" | "removed" | "busy"; code?: string };

function isInstalledApp(): boolean {
  try {
    return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** The passkey is gone on our side: next visit, no Face ID button in this browser. */
function forgetHint() {
  try {
    document.cookie = `${PASSKEY_HINT_COOKIE}=; Max-Age=0; path=/; SameSite=Lax`;
  } catch {
    // best effort
  }
}

const lineFor = (reason: PasskeyFailure): Problem["line"] => (reason === "not_found" ? "removed" : reason === "rate_limited" ? "busy" : "failed");

/**
 * "Sign in with Face ID / fingerprint" on /signin (S2b). Shown only when the PASSKEYS flag isn't off
 * (decided on the server), this device can hold a passkey, AND either this browser used / turned on
 * Face ID before (hint cookie; then it goes first) or this is the Home Screen app (then it goes last). Any failure keeps every other option on
 * screen and adds one short line + the error code in small print. The WebAuthn code loads on tap.
 */
export function PasskeySignIn({ hinted, as, next }: Props) {
  const t = useTranslations("passkey");
  const tc = useTranslations("signin");
  const router = useRouter();
  const [supported, setSupported] = useState<boolean | null>(hinted ? true : null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  useEffect(() => {
    let live = true;
    // Without the hint, only the Home Screen app shows it (it keeps its own cookies, so it never
    // sees Safari's hint). In a browser tab the button would only lead to iPhone's "no passkeys
    // saved · scan QR code" sheet for someone who never turned it on there.
    const check = !hinted && !isInstalledApp() ? Promise.resolve(false) : platformPasskeyAvailable();
    void check.then((yes) => live && setSupported(yes));
    return () => {
      live = false;
    };
  }, [hinted]);

  if (!supported) return null;

  const run = async () => {
    setBusy(true);
    setProblem(null);
    try {
      // Everything a sign-in needs downloads on tap, not with the screen.
      const [ceremony, local, start] = await Promise.all([import(/* webpackChunkName: "key" */ "@/lib/passkey/webauthn"), import("@/lib/onboarding/local"), passkeySignInStart()]);
      if (!start.ok) {
        setProblem({ line: lineFor(start.reason), code: start.detail ?? start.reason });
        return;
      }
      const signed = await ceremony.getPasskey(start.options);
      if (!signed.ok) {
        reportPasskeyEvent(signed.reason === "cancelled" ? "pk_signin_cancelled" : "pk_signin_failed");
        setProblem({ line: "failed", code: signed.detail ?? signed.reason });
        return;
      }
      const done = await passkeySignInFinish({ challengeId: start.challengeId, credential: signed.credential, as, next, local: local.localAnswers() });
      if (!done.ok) {
        if (done.reason === "not_found") forgetHint();
        setProblem({ line: lineFor(done.reason), code: done.detail ?? done.reason });
        return;
      }
      local.afterSignInStep(done.to);
      router.replace(done.to);
    } catch {
      // Network gone, chunk failed to load…: same quiet fallback.
      setProblem({ line: "failed", code: "network" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Button variant={hinted ? "primary" : "secondary"} onClick={run} disabled={busy} aria-busy={busy}>
        <Fingerprint aria-hidden />
        {busy ? t("signInWorking") : t("signIn")}
      </Button>
      {/* Without the hint the button shows only in the Home Screen app, for everyone: say who it's for. */}
      {!hinted && <p className="mt-2 text-center text-small text-ink-3">{t("signInInstalledNote")}</p>}
      {problem && (
        <p role="alert" className="mt-3 rounded-card bg-surface p-4 text-body text-ink shadow-card">
          {t(problem.line)}
          {problem.code && /^[A-Za-z0-9_]{1,40}$/.test(problem.code) && (
            <span className="mt-1 block text-small text-ink-3 [overflow-wrap:anywhere]">{tc("errorCode", { code: problem.code })}</span>
          )}
        </p>
      )}
    </div>
  );
}
