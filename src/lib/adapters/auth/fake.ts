import type { AuthAdapter, AuthOutcome, Session } from "./types";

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
  async getSession() {
    return this.session;
  }
  async signOut() {
    this.session = null;
  }
}
