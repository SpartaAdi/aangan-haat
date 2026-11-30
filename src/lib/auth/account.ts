import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { SupabaseAuthAdapter } from "@/lib/adapters/auth/supabase";
import type { Session } from "@/lib/adapters/auth";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { ConsentRow } from "@/lib/consent";
import { INTENT_COOKIE, MOBILE_SKIP_COOKIE, nextStep, parseIntent, type AccountState, type FlowStep, type SignInIntent } from "./flow";

export const auth = () => new SupabaseAuthAdapter();

export type Profile = {
  id: string;
  phone: string | null;
  full_name: string | null;
  tower_id: number | null;
  roles: string[];
  last_mode: "resident" | "host";
  locale: "en" | "hi";
  text_size: "normal" | "large";
  /** Seen only by the owner (RLS) — never public, never hosts. */
  flat_no: string | null;
  flat_status: "unverified" | "pending" | "verified";
  tower: { code: string } | null;
};

export type Account = AccountState & { session: Session; profile: Profile };

type Claims = {
  sub?: string;
  phone?: string;
  email?: string;
  app_metadata?: { provider?: string };
  user_metadata?: { full_name?: string; name?: string };
};

/**
 * Who is signed in, from the access token itself (getClaims verifies the signature locally with the
 * project's public key; no round trip to the Auth server on every page).
 */
async function sessionFromClaims(): Promise<Session | null> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  const c = (data?.claims ?? null) as Claims | null;
  if (error || !c?.sub) return null;
  const meta = c.user_metadata ?? {};
  return {
    userId: c.sub,
    phone: c.phone || undefined,
    email: c.email || undefined,
    provider: c.app_metadata?.provider,
    suggestedName: meta.full_name ?? meta.name,
  };
}

/**
 * Signed-in person with profile + current consents, or null for guests / auth not set up.
 * Use this in Server Actions (always fresh). Pages use `loadAccount` (once per request).
 */
export async function loadAccountFresh(): Promise<Account | null> {
  if (!supabaseConfig()) return null;
  const store = await cookies();
  if (!store.getAll().some((c) => c.name.startsWith("sb-"))) return null; // guest: no network at all
  const session = await sessionFromClaims();
  if (!session) return null;
  const supabase = await createSupabaseServer();
  const [{ data: profile }, { data: consents }] = await Promise.all([
    supabase.from("profile").select("id, phone, full_name, tower_id, roles, last_mode, locale, text_size, flat_no, flat_status, tower:tower_id(code)").eq("id", session.userId).maybeSingle(),
    supabase.from("consent_current").select("purpose, granted, text_version"),
  ]);
  if (!profile) return null;
  const p = profile as unknown as Profile;
  return {
    session,
    profile: p,
    fullName: p.full_name,
    phone: session.phone ?? p.phone,
    consents: (consents ?? []) as ConsentRow[],
  };
}

/** Same as loadAccountFresh, but computed once per page render however many components ask. */
export const loadAccount = cache(loadAccountFresh);

export async function readIntent(): Promise<SignInIntent> {
  return parseIntent((await cookies()).get(INTENT_COOKIE)?.value);
}

export async function currentStep(account: Account): Promise<FlowStep> {
  const store = await cookies();
  return nextStep(account, await readIntent(), store.get(MOBILE_SKIP_COOKIE)?.value === "1");
}
