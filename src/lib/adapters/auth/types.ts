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
  | "email_taken"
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

export type MfaStatus = { aal: "aal1" | "aal2" | null; amr: unknown; totpFactorId: string | null; hasEmail: boolean };

/** Passkeys (S2b). WebAuthn JSON passes through untouched: Supabase checks every byte. */
export type PasskeyFailureReason = import("@/lib/auth/passkey").PasskeyFailure;
export type PasskeyStep<T> = ({ ok: true } & T) | { ok: false; reason: PasskeyFailureReason; detail?: string };
/** Options for navigator.credentials.create/get, as JSON (base64url strings). */
export type PasskeyOptionsJSON = Record<string, unknown>;
/** Serialized PublicKeyCredential from the browser. */
export type PasskeyCredentialJSON = Record<string, unknown>;
export type PasskeyItem = { id: string; name: string | null; createdAt: string; lastUsedAt: string | null };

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
  /** Signed-in user: challenge to create a passkey on this device. */
  passkeyRegisterOptions(): Promise<PasskeyStep<{ challengeId: string; options: PasskeyOptionsJSON }>>;
  /** Signed-in user: store the new passkey, named by device type ("iphone" | "android" | …). */
  passkeyRegisterVerify(challengeId: string, credential: PasskeyCredentialJSON, name: string): Promise<PasskeyStep<{ id: string }>>;
  /** Nobody signed in: challenge for a passkey sign-in. */
  passkeySignInOptions(): Promise<PasskeyStep<{ challengeId: string; options: PasskeyOptionsJSON }>>;
  /** Check the signed challenge; on success the session cookies are set (httpOnly). */
  passkeySignInVerify(challengeId: string, credential: PasskeyCredentialJSON): Promise<PasskeyStep<object>>;
  listPasskeys(): Promise<PasskeyStep<{ items: PasskeyItem[] }>>;
  removePasskey(id: string): Promise<PasskeyStep<object>>;
  // ---------- admin second factor (S3a): TOTP via Supabase MFA ----------
  /** aal + amr from the verified access token, and the person's verified TOTP factor (if any). */
  mfaStatus(): Promise<MfaStatus>;
  /** New TOTP factor: QR (SVG data URI) + the secret for typing in by hand. Drops unfinished ones first. */
  mfaEnrolStart(): Promise<{ ok: true; factorId: string; qr: string; secret: string } | { ok: false; reason: AuthFailure; detail?: string }>;
  /** Checks a 6-digit code against the factor; on success the session becomes aal2 (new cookies). */
  mfaVerify(factorId: string, code: string): Promise<AuthOutcome>;
  /** Adds an email to the signed-in account (6-digit code to that address). Needed before TOTP. */
  addEmailStart(email: string): Promise<AuthOutcome>;
  addEmailVerify(email: string, code: string): Promise<AuthOutcome>;
  getSession(): Promise<Session | null>;
  signOut(): Promise<void>;
}
