"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth, loadAccountFresh } from "@/lib/auth/account";
import { getTranslations } from "next-intl/server";
import { deviceFromUserAgent, passkeyAccountLabel, passkeysAllowedFor, UUID, withAccountLabel, type PasskeyFailure } from "@/lib/auth/passkey";
import { clearPasskeyHint, isChallengeId, isCredentialJSON, setPasskeyHint } from "@/lib/auth/passkey-server";
import { allow, clientIp, countEvent } from "@/lib/auth/phone-guard";
import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";

/**
 * Passkeys for a SIGNED-IN person (S2b): the offer after sign-in, "Add this device", remove.
 * Each one checks the PASSKEYS flag + allowlist on the server. None of them ever throws:
 * a failure is a small line on screen, never a dead end.
 */
type Fail = { ok: false; reason: PasskeyFailure; detail?: string };

async function allowedUser(): Promise<{ userId: string; fullName: string | null } | Fail> {
  const account = await loadAccountFresh().catch(() => null);
  if (!account) return { ok: false, reason: "signed_out" };
  if (!passkeysAllowedFor(account.session.userId)) return { ok: false, reason: "off" };
  return { userId: account.session.userId, fullName: account.profile.full_name };
}

/** Offer sheet: only if this person may use passkeys and has none yet. The device checks are in the browser. */
export async function passkeyOfferCheck(): Promise<{ show: boolean }> {
  try {
    const who = await allowedUser();
    if ("ok" in who) return { show: false };
    // An account with an authenticator app (admin) can't add a passkey before typing its code:
    // no offer then (Profile asks for the code instead).
    const mfa = await auth().mfaStatus();
    if (mfa.totpFactorId && mfa.aal !== "aal2") return { show: false };
    const list = await auth().listPasskeys();
    return { show: list.ok && list.items.length === 0 };
  } catch {
    return { show: false };
  }
}

export async function passkeyRegisterStart(): Promise<{ ok: true; challengeId: string; options: Record<string, unknown> } | Fail> {
  try {
    const who = await allowedUser();
    if ("ok" in who) return who;
    const scale = isLocalSupabase(supabaseConfig()?.url) ? 100 : 1;
    if (!(await allow("pk_register_ip", `ip:${clientIp(await headers())}`, 30 * scale, 3600))) return { ok: false, reason: "rate_limited" };
    const start = await auth().passkeyRegisterOptions();
    if (!start.ok) return start;
    // The phone's sheet would otherwise say "…for 919800000000". Only the label changes; Supabase
    // checks user.id and the signed challenge, not the name (proved by tests/e2e/passkeys.spec.ts).
    const t = await getTranslations("passkey");
    return { ...start, options: withAccountLabel(start.options, passkeyAccountLabel(who.fullName, t("accountBrand"))) };
  } catch {
    return { ok: false, reason: "failed", detail: "start_exception" };
  }
}

export async function passkeyRegisterFinish(input: { challengeId: string; credential: unknown }): Promise<{ ok: true; id: string } | Fail> {
  try {
    const who = await allowedUser();
    if ("ok" in who) return who;
    if (!isChallengeId(input.challengeId) || !isCredentialJSON(input.credential)) return { ok: false, reason: "failed", detail: "bad_request" };
    // Named by device type only ("iphone", "android", "computer"); the user agent itself is never stored.
    const name = deviceFromUserAgent((await headers()).get("user-agent"));
    const res = await auth().passkeyRegisterVerify(input.challengeId, input.credential, name);
    if (!res.ok) {
      await countEvent("pk_register_failed").catch(() => undefined);
      return res;
    }
    await countEvent("pk_registered").catch(() => undefined);
    await setPasskeyHint();
    revalidatePath("/profile");
    revalidatePath("/profile/settings");
    // S9c V-7: the phone remembers this id, so "Add this device" hides on this phone only.
    return { ok: true, id: res.id };
  } catch {
    return { ok: false, reason: "failed", detail: "verify_exception" };
  }
}

export async function passkeyRemove(input: { id: string }): Promise<{ ok: true } | Fail> {
  try {
    if (typeof input.id !== "string" || !UUID.test(input.id)) return { ok: false, reason: "failed", detail: "bad_request" };
    const account = await loadAccountFresh().catch(() => null);
    if (!account) return { ok: false, reason: "signed_out" };
    const res = await auth().removePasskey(input.id);
    if (!res.ok) return res;
    await countEvent("pk_removed").catch(() => undefined);
    const left = await auth().listPasskeys();
    // No passkeys left on the account: codes next time, so the device hint goes too.
    if (left.ok && left.items.length === 0) await clearPasskeyHint();
    revalidatePath("/profile");
    revalidatePath("/profile/settings");
    return { ok: true };
  } catch {
    return { ok: false, reason: "failed", detail: "remove_exception" };
  }
}

/**
 * Accounts with an authenticator app (S3a admins): Supabase lets them add or remove passkeys only
 * after the authenticator code in this sign-in (aal2). Profile asks for the code, then retries.
 */
export async function passkeyStepUp(code: string): Promise<{ ok: true } | { ok: false; problem: "wrong" | "busy" | "failed" }> {
  try {
    const account = await loadAccountFresh().catch(() => null);
    if (!account) return { ok: false, problem: "failed" };
    const c = String(code ?? "").replace(/\D/g, "");
    if (!/^\d{6}$/.test(c)) return { ok: false, problem: "wrong" };
    const mfa = await auth().mfaStatus();
    if (!mfa.totpFactorId) return { ok: false, problem: "failed" };
    if (!(await allow("pk_totp", `user:${account.session.userId}`, 10, 600))) return { ok: false, problem: "busy" };
    const res = await auth().mfaVerify(mfa.totpFactorId, c);
    if (res.ok) return { ok: true };
    return { ok: false, problem: res.reason === "wrong_code" ? "wrong" : res.reason === "rate_limited" ? "busy" : "failed" };
  } catch {
    return { ok: false, problem: "failed" };
  }
}
