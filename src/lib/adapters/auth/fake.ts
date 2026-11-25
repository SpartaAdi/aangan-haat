import type { AuthAdapter, AuthResult, Session } from "./types";

/** Fake for tests and local dev. Every code is FAKE_CODE. Sends nothing. */
export const FAKE_CODE = "123456";

export class FakeAuthAdapter implements AuthAdapter {
  private session: Session | null = null;
  readonly sent: Array<{ to: string; kind: "phone" | "email" }> = [];

  async sendPhoneCode(phoneE164: string) {
    this.sent.push({ to: phoneE164, kind: "phone" });
    return { ok: true };
  }
  async verifyPhoneCode(phoneE164: string, code: string): Promise<AuthResult> {
    if (code !== FAKE_CODE) return { ok: false, reason: "wrong_code" };
    this.session = { userId: `fake-${phoneE164}`, phone: phoneE164 };
    return { ok: true, session: this.session };
  }
  async sendEmailCode(email: string) {
    this.sent.push({ to: email, kind: "email" });
    return { ok: true };
  }
  async verifyEmailCode(email: string, code: string): Promise<AuthResult> {
    if (code !== FAKE_CODE) return { ok: false, reason: "wrong_code" };
    this.session = { userId: `fake-${email}`, email };
    return { ok: true, session: this.session };
  }
  async signInWithGoogle() {
    this.session = { userId: "fake-google", email: "sample@example.com" };
  }
  async getSession() {
    return this.session;
  }
  async signOut() {
    this.session = null;
  }
}
