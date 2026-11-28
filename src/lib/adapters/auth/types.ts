/**
 * AuthAdapter — ARCHITECTURE.md §1/§5. One identity system: Supabase Auth.
 * Server-side only (Server Actions / Route Handlers): the browser never talks to Supabase,
 * so every auth cookie is set by the server. No passwords, ever.
 */
export type AuthFailure =
  | "invalid_input"
  | "wrong_code"
  | "expired"
  | "rate_limited"
  | "send_failed"
  | "not_configured"
  | "phone_taken"
  | "unknown";

/** `detail` = the provider's own short error code (e.g. "flow_state_expired"), for support only. */
export type AuthOutcome = { ok: true } | { ok: false; reason: AuthFailure; detail?: string };

export interface Session {
  userId: string;
  phone?: string;
  email?: string;
  /** "phone" | "email" | "google" … */
  provider?: string;
  /** Name from Google, if any — used to pre-fill "What should neighbours call you?". */
  suggestedName?: string;
}

export interface AuthAdapter {
  /** phone = 12 digits 91XXXXXXXXXX */
  sendPhoneCode(phone: string): Promise<AuthOutcome>;
  verifyPhoneCode(phone: string, code: string): Promise<AuthOutcome>;
  sendEmailCode(email: string): Promise<AuthOutcome>;
  verifyEmailCode(email: string, code: string): Promise<AuthOutcome>;
  /** Returns the Google consent URL; the PKCE verifier is stored in a server cookie. */
  googleUrl(redirectTo: string): Promise<{ ok: true; url: string } | { ok: false; reason: AuthFailure }>;
  /** OAuth callback: swap ?code= for a session. */
  exchangeCode(code: string): Promise<AuthOutcome>;
  /** Add a mobile number to the signed-in account (Google/email users). */
  sendAddPhoneCode(phone: string): Promise<AuthOutcome>;
  verifyAddPhoneCode(phone: string, code: string): Promise<AuthOutcome>;
  /**
   * Firebase path: open a Supabase session for a number the server has ALREADY proven
   * (checked Firebase token). kind "sms" = sign in; "phone_change" = add it to the signed-in account.
   */
  bridgePhone(phone: string, kind: "sms" | "phone_change"): Promise<AuthOutcome>;
  getSession(): Promise<Session | null>;
  signOut(): Promise<void>;
}
