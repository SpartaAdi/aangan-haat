import "server-only";
import type { AuthError, SupabaseClient, User } from "@supabase/supabase-js";
import { getSmsAdapter } from "@/lib/adapters/phone-verify";
import { clearChallenge, countWrongAttempt, readChallenge, TOKEN_REF, type ChallengeKind } from "@/lib/auth/sms-bridge";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { AuthAdapter, AuthFailure, AuthOutcome, Session } from "./types";

const ok: AuthOutcome = { ok: true };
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
    return verifyPhone(await this.client(), phone, code, "sms");
  }

  async sendEmailCode(email: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    return error ? fail(mapAuthError(error)) : ok;
  }

  async verifyEmailCode(email: string, code: string) {
    const supabase = await this.client();
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    return error ? fail(mapAuthError(error, true)) : ok;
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
    if (!error) return ok;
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
