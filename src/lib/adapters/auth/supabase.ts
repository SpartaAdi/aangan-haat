import "server-only";
import type { AuthError, SupabaseClient, User } from "@supabase/supabase-js";
import { getSmsAdapter } from "@/lib/adapters/phone-verify";
import { clearChallenge, countWrongAttempt, readChallenge, TOKEN_REF, type ChallengeKind } from "@/lib/auth/sms-bridge";
import { passkeyFailureFromSupabase, supportCode } from "@/lib/auth/passkey";
import { countEventLater } from "@/lib/auth/phone-guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { AuthAdapter, AuthFailure, AuthOutcome, MfaStatus, PasskeyCredentialJSON, PasskeyStep, Session } from "./types";

const ok: AuthOutcome = { ok: true };

/** Daily count of a completed sign-in (counts only; written after the response, never blocks the sign-in). */
async function counted(outcome: AuthOutcome, event: "signin_phone" | "signin_email" | "signin_google"): Promise<AuthOutcome> {
  if (outcome.ok) await countEventLater(event);
  return outcome;
}
const fail = (reason: AuthFailure): AuthOutcome => ({ ok: false, reason });

/** Maps Supabase Auth errors to the few reasons the screens explain. */
export function mapAuthError(error: Pick<AuthError, "code" | "status"> | null | undefined, verifying = false): AuthFailure {
  if (!error) return "unknown";
  const code = error.code ?? "";
  if (error.status === 429 || code.startsWith("over_") || code.includes("rate_limit")) return "rate_limited";
  if (code === "otp_expired" || code === "invalid_credentials") return verifying ? "wrong_code" : "expired";
  if (code === "phone_exists" || code === "phone_already_exists") return "phone_taken";
  if (code === "validation_failed" || code === "email_address_invalid" || code === "phone_not_confirmed") return "invalid_input";
  if (code === "sms_send_failed" || code.startsWith("hook_") || code === "unexpected_failure") return "send_failed";
  return "unknown";
}

/** Supabase passkey error → our reason + its own short code for the small print. */
function pkFail(error: { code?: string; status?: number; name?: string }): { ok: false; reason: ReturnType<typeof passkeyFailureFromSupabase>; detail?: string } {
  return { ok: false, reason: passkeyFailureFromSupabase(error.code, error.status), detail: supportCode(error.code ?? (error.status ? `status_${error.status}` : undefined)) };
}

export function toSession(user: User): Session {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name = typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : undefined;
  return {
    userId: user.id,
    phone: user.phone || undefined,
    email: user.email || undefined,
    provider: typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : undefined,
    suggestedName: name,
  };
}

/**
 * Phone codes: VerifyNow sends and checks its own code; on "yes" we complete Supabase's own
 * phone sign-in with the code Supabase generated (kept encrypted by the hook), then delete it.
 * Supabase test numbers never reach the hook: for those (and only when no challenge exists)
 * the typed code goes straight to Supabase, which checks it against its fixed test code.
 */
async function verifyPhone(supabase: SupabaseClient, phone: string, code: string, kind: ChallengeKind): Promise<AuthOutcome> {
  const challenge = await readChallenge(phone, kind);
  let token = code;
  // Firebase mode: a stashed code is released ONLY by bridgePhone (after a checked Firebase token),
  // never in exchange for a typed code.
  if (challenge?.providerRef === TOKEN_REF) return fail("not_configured");
  if (challenge) {
    const result = await getSmsAdapter().verify(phone, challenge.providerRef, code);
    if (result === "wrong_code") {
      const left = await countWrongAttempt(phone);
      return fail(left === 0 ? "rate_limited" : "wrong_code");
    }
    if (result !== "ok") {
      if (result === "expired" || result === "too_many") await clearChallenge(phone);
      return fail(result === "too_many" ? "rate_limited" : result === "expired" ? "expired" : "unknown");
    }
    token = challenge.supabaseOtp;
    // Used: delete before anything else can read it.
    await clearChallenge(phone);
  }
  const { error } = await supabase.auth.verifyOtp({ phone: `+${phone}`, token, type: kind });
  return error ? fail(mapAuthError(error, true)) : ok;
}

export class SupabaseAuthAdapter implements AuthAdapter {
  private client(): Promise<SupabaseClient> {
    return createSupabaseServer();
  }

  async sendPhoneCode(phone: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.signInWithOtp({ phone: `+${phone}`, options: { channel: "sms", shouldCreateUser: true } });
    return error ? fail(mapAuthError(error)) : ok;
  }

  async verifyPhoneCode(phone: string, code: string) {
    return counted(await verifyPhone(await this.client(), phone, code, "sms"), "signin_phone");
  }

  async sendEmailCode(email: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    return error ? fail(mapAuthError(error)) : ok;
  }

  async verifyEmailCode(email: string, code: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    return counted(error ? fail(mapAuthError(error, true)) : ok, "signin_email");
  }

  async googleUrl(redirectTo: string) {
    const supabase = await this.client();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) return { ok: false as const, reason: error?.code === "validation_failed" ? ("not_configured" as const) : mapAuthError(error) };
    return { ok: true as const, url: data.url };
  }

  async exchangeCode(code: string): Promise<AuthOutcome> {
    const supabase = await this.client();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return counted(ok, "signin_google");
    const raw = (error.code ?? `status_${error.status ?? "x"}`).toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40);
    return { ok: false, reason: mapAuthError(error, true), detail: raw };
  }

  async sendAddPhoneCode(phone: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.updateUser({ phone: `+${phone}` });
    return error ? fail(mapAuthError(error)) : ok;
  }

  async verifyAddPhoneCode(phone: string, code: string) {
    return verifyPhone(await this.client(), phone, code, "phone_change");
  }

  /**
   * Firebase path: the number is already proven (checked Firebase token, matching number). Ask
   * Supabase for its normal phone sign-in; the Send SMS Hook keeps Supabase's code (encrypted) and
   * SENDS NOTHING; read it back once, delete it, and complete the sign-in → httpOnly session cookies.
   */
  async bridgePhone(phone: string, kind: ChallengeKind): Promise<AuthOutcome> {
    const supabase = await this.client();
    const start =
      kind === "sms"
        ? await supabase.auth.signInWithOtp({ phone: `+${phone}`, options: { channel: "sms", shouldCreateUser: true } })
        : await supabase.auth.updateUser({ phone: `+${phone}` });
    if (start.error) return fail(mapAuthError(start.error));
    const challenge = await readChallenge(phone, kind);
    if (!challenge || challenge.providerRef !== TOKEN_REF) return fail("send_failed");
    // Single use: delete before anything else can read it.
    await clearChallenge(phone);
    const { error } = await supabase.auth.verifyOtp({ phone: `+${phone}`, token: challenge.supabaseOtp, type: kind });
    const outcome = error ? fail(mapAuthError(error, true)) : ok;
    return kind === "sms" ? counted(outcome, "signin_phone") : outcome;
  }

  // ---------- passkeys (Supabase beta): the server half of each WebAuthn ceremony ----------
  async passkeyRegisterOptions() {
    const { data, error } = await (await this.client()).auth.passkey.startRegistration();
    if (error || !data) return pkFail(error ?? {});
    return { ok: true as const, challengeId: data.challenge_id, options: data.options as unknown as Record<string, unknown> };
  }

  async passkeyRegisterVerify(challengeId: string, credential: PasskeyCredentialJSON, name: string): Promise<PasskeyStep<{ id: string }>> {
    const supabase = await this.client();
    const { data, error } = await supabase.auth.passkey.verifyRegistration({
      challengeId,
      // Supabase validates the whole credential; we only pass it on.
      credential: credential as unknown as Parameters<typeof supabase.auth.passkey.verifyRegistration>[0]["credential"],
    });
    if (error || !data) return pkFail(error ?? {});
    // The name is a device type, never the user agent. Best effort: a missing name is shown as "Passkey".
    await supabase.auth.passkey.update({ passkeyId: data.id, friendlyName: name }).catch(() => undefined);
    return { ok: true, id: data.id };
  }

  async passkeySignInOptions() {
    const { data, error } = await (await this.client()).auth.passkey.startAuthentication();
    if (error || !data) return pkFail(error ?? {});
    return { ok: true as const, challengeId: data.challenge_id, options: data.options as unknown as Record<string, unknown> };
  }

  async passkeySignInVerify(challengeId: string, credential: PasskeyCredentialJSON): Promise<PasskeyStep<object>> {
    const supabase = await this.client();
    const { data, error } = await supabase.auth.passkey.verifyAuthentication({
      challengeId,
      credential: credential as unknown as Parameters<typeof supabase.auth.passkey.verifyAuthentication>[0]["credential"],
    });
    if (error || !data?.session) return pkFail(error ?? {});
    return { ok: true };
  }

  async listPasskeys() {
    const { data, error } = await (await this.client()).auth.passkey.list();
    if (error || !data) return pkFail(error ?? {});
    const items = data.map((p) => ({ id: p.id, name: p.friendly_name ?? null, createdAt: p.created_at, lastUsedAt: p.last_used_at ?? null }));
    return { ok: true as const, items };
  }

  async removePasskey(id: string): Promise<PasskeyStep<object>> {
    const { error } = await (await this.client()).auth.passkey.delete({ passkeyId: id });
    return error ? pkFail(error) : { ok: true };
  }

  // ---------- admin TOTP ----------
  async mfaStatus(): Promise<MfaStatus> {
    const supabase = await this.client();
    const [{ data: claims }, { data: factors }] = await Promise.all([supabase.auth.getClaims(), supabase.auth.mfa.listFactors()]);
    const c = (claims?.claims ?? {}) as { aal?: string; amr?: unknown; email?: string };
    const totp = factors?.totp?.find((f) => f.status === "verified") ?? null;
    return { aal: c.aal === "aal2" ? "aal2" : c.aal === "aal1" ? "aal1" : null, amr: c.amr ?? null, totpFactorId: totp?.id ?? null, hasEmail: !!c.email };
  }

  async mfaEnrolStart() {
    const supabase = await this.client();
    // A half-finished enrolment (QR shown, code never typed) blocks a new one with the same name.
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.all ?? []) {
      if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Aangan admin ${Date.now()}`, issuer: "Aangan Haat" });
    if (error || !data || data.type !== "totp") return { ok: false as const, reason: mapAuthError(error), detail: supportCode(error?.code) };
    return { ok: true as const, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  }

  async mfaVerify(factorId: string, code: string): Promise<AuthOutcome> {
    const supabase = await this.client();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (!error) return ok;
    if (error.code === "mfa_verification_failed" || error.code === "invalid_credentials") return fail("wrong_code");
    return fail(mapAuthError(error, true));
  }

  async addEmailStart(email: string): Promise<AuthOutcome> {
    const { error } = await (await this.client()).auth.updateUser({ email });
    if (error?.code === "email_exists") return fail("email_taken");
    return error ? fail(mapAuthError(error)) : ok;
  }

  async addEmailVerify(email: string, code: string): Promise<AuthOutcome> {
    const { error } = await (await this.client()).auth.verifyOtp({ email, token: code, type: "email_change" });
    return error ? fail(mapAuthError(error, true)) : ok;
  }

  async getSession() {
    const supabase = await this.client();
    const { data } = await supabase.auth.getUser();
    return data.user ? toSession(data.user) : null;
  }

  async signOut() {
    const supabase = await this.client();
    await supabase.auth.signOut({ scope: "local" });
  }
}
