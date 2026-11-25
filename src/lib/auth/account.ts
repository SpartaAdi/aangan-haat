import "server-only";
import { cookies } from "next/headers";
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
  tower: { code: string } | null;
};

export type Account = AccountState & { session: Session; profile: Profile };

/** Signed-in person with profile + current consents, or null for guests / auth not set up. */
export async function loadAccount(): Promise<Account | null> {
  if (!supabaseConfig()) return null;
  const session = await auth().getSession();
  if (!session) return null;
  const supabase = await createSupabaseServer();
  const [{ data: profile }, { data: consents }] = await Promise.all([
    supabase.from("profile").select("id, phone, full_name, tower_id, roles, last_mode, locale, text_size, tower:tower_id(code)").eq("id", session.userId).maybeSingle(),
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

export async function readIntent(): Promise<SignInIntent> {
  return parseIntent((await cookies()).get(INTENT_COOKIE)?.value);
}

export async function currentStep(account: Account): Promise<FlowStep> {
  const store = await cookies();
  return nextStep(account, await readIntent(), store.get(MOBILE_SKIP_COOKIE)?.value === "1");
}
