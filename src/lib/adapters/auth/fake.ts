import type { AuthAdapter, AuthOutcome, PasskeyItem, PasskeyStep, Session } from "./types";

/** Fake for unit tests. Every code is FAKE_CODE. Sends nothing. */
export const FAKE_CODE = "123456";

export class FakeAuthAdapter implements AuthAdapter {
  private session: Session | null = null;
  readonly sent: Array<{ to: string; kind: "phone" | "email" | "add_phone" }> = [];

  private check(code: string, session: Session): AuthOutcome {
    if (code !== FAKE_CODE) return { ok: false, reason: "wrong_code" };
    this.session = session;
    return { ok: true };
  }
  async sendPhoneCode(phone: string): Promise<AuthOutcome> {
    this.sent.push({ to: phone, kind: "phone" });
    return { ok: true };
  }
  async verifyPhoneCode(phone: string, code: string) {
    return this.check(code, { userId: `fake-${phone}`, phone, provider: "phone" });
  }
  async sendEmailCode(email: string): Promise<AuthOutcome> {
    this.sent.push({ to: email, kind: "email" });
    return { ok: true };
  }
  async verifyEmailCode(email: string, code: string) {
    return this.check(code, { userId: `fake-${email}`, email, provider: "email" });
  }
  async googleUrl(redirectTo: string) {
    return { ok: true as const, url: `https://accounts.example.test/?redirect=${encodeURIComponent(redirectTo)}` };
  }
  async exchangeCode(): Promise<AuthOutcome> {
    this.session = { userId: "fake-google", email: "sample@example.com", provider: "google", suggestedName: "Sample Person" };
    return { ok: true };
  }
  async sendAddPhoneCode(phone: string): Promise<AuthOutcome> {
    if (!this.session) return { ok: false, reason: "unknown" };
    this.sent.push({ to: phone, kind: "add_phone" });
    return { ok: true };
  }
  async verifyAddPhoneCode(phone: string, code: string): Promise<AuthOutcome> {
    if (!this.session) return { ok: false, reason: "unknown" };
    return this.check(code, { ...this.session, phone });
  }
  async bridgePhone(phone: string, kind: "sms" | "phone_change"): Promise<AuthOutcome> {
    if (kind === "phone_change") {
      if (!this.session) return { ok: false, reason: "unknown" };
      this.session = { ...this.session, phone };
    } else this.session = { userId: `fake-${phone}`, phone, provider: "phone" };
    return { ok: true };
  }
  // Passkeys: one fake device; the "credential" is just the challenge id signed back.
  readonly passkeys: Array<PasskeyItem & { userId: string }> = [];
  private challenge = 0;
  async passkeyRegisterOptions() {
    if (!this.session) return { ok: false as const, reason: "signed_out" as const };
    return { ok: true as const, challengeId: `reg-${++this.challenge}`, options: { challenge: "fake" } };
  }
  async passkeyRegisterVerify(challengeId: string, _credential: Record<string, unknown>, name: string): Promise<PasskeyStep<{ id: string }>> {
    if (!this.session) return { ok: false, reason: "signed_out" };
    if (this.passkeys.filter((p) => p.userId === this.session!.userId).length >= 10) return { ok: false, reason: "limit" };
    const id = `pk-${challengeId}`;
    this.passkeys.push({ id, name, createdAt: new Date(0).toISOString(), lastUsedAt: null, userId: this.session.userId });
    return { ok: true, id };
  }
  async passkeySignInOptions() {
    return { ok: true as const, challengeId: `auth-${++this.challenge}`, options: { challenge: "fake" } };
  }
  async passkeySignInVerify(_challengeId: string, credential: Record<string, unknown>): Promise<PasskeyStep<object>> {
    const found = this.passkeys.find((p) => p.id === credential.id);
    if (!found) return { ok: false, reason: "not_found", detail: "webauthn_verification_failed" };
    this.session = { userId: found.userId, provider: "passkey" };
    return { ok: true };
  }
  async listPasskeys() {
    if (!this.session) return { ok: false as const, reason: "signed_out" as const };
    const uid = this.session.userId;
    return { ok: true as const, items: this.passkeys.filter((p) => p.userId === uid).map(({ userId: _u, ...p }) => p) };
  }
  async removePasskey(id: string): Promise<PasskeyStep<object>> {
    const i = this.passkeys.findIndex((p) => p.id === id && p.userId === this.session?.userId);
    if (i < 0) return { ok: false, reason: "failed" };
    this.passkeys.splice(i, 1);
    return { ok: true };
  }
  /** Fake TOTP: the factor exists once enrolled; FAKE_CODE verifies it. */
  private totp: { id: string; verified: boolean } | null = null;
  private aal2At: number | null = null;
  async mfaStatus() {
    return {
      aal: this.session ? (this.aal2At ? ("aal2" as const) : ("aal1" as const)) : null,
      amr: this.aal2At ? [{ method: "totp", timestamp: Math.floor(this.aal2At / 1000) }] : [],
      totpFactorId: this.totp?.verified ? this.totp.id : null,
      hasEmail: !!this.session?.email,
    };
  }
  async mfaEnrolStart() {
    if (!this.session) return { ok: false as const, reason: "unknown" as const };
    this.totp = { id: "fake-factor", verified: false };
    return { ok: true as const, factorId: this.totp.id, qr: "data:image/svg+xml;utf8,<svg/>", secret: "FAKESECRET" };
  }
  async mfaVerify(factorId: string, code: string) {
    if (!this.session || this.totp?.id !== factorId) return { ok: false as const, reason: "unknown" as const };
    if (code !== FAKE_CODE) return { ok: false as const, reason: "wrong_code" as const };
    this.totp.verified = true;
    this.aal2At = Date.now();
    return { ok: true as const };
  }
  async addEmailStart(email: string) {
    if (!this.session) return { ok: false as const, reason: "unknown" as const };
    this.sent.push({ to: email, kind: "email" });
    return { ok: true as const };
  }
  async addEmailVerify(email: string, code: string) {
    if (!this.session || code !== FAKE_CODE) return { ok: false as const, reason: "wrong_code" as const };
    this.session = { ...this.session, email };
    return { ok: true as const };
  }
  async getSession() {
    return this.session;
  }
  async signOut() {
    this.session = null;
  }
}
