/** AuthAdapter — ARCHITECTURE.md §1/§5. Real implementation (Supabase Auth) arrives in S2. No passwords, ever. */
export interface Session {
  userId: string;
  phone?: string;
  email?: string;
}

export type AuthResult = { ok: true; session: Session } | { ok: false; reason: "wrong_code" | "expired" | "rate_limited" | "unknown" };

export interface AuthAdapter {
  sendPhoneCode(phoneE164: string): Promise<{ ok: boolean }>;
  verifyPhoneCode(phoneE164: string, code: string): Promise<AuthResult>;
  sendEmailCode(email: string): Promise<{ ok: boolean }>;
  verifyEmailCode(email: string, code: string): Promise<AuthResult>;
  signInWithGoogle(): Promise<void>;
  getSession(): Promise<Session | null>;
  signOut(): Promise<void>;
}
