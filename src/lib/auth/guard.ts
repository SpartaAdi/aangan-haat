import "server-only";
import { redirect } from "next/navigation";
import { currentStep, loadAccount, type Account } from "./account";
import { STEP_PATH, type FlowStep } from "./flow";

/** For a sign-in step page: must be signed in, and this must be the step they're on. */
export async function requireStep(step: FlowStep): Promise<Account> {
  const account = await loadAccount();
  if (!account) redirect("/signin");
  const now = await currentStep(account);
  if (now !== step) redirect(STEP_PATH[now]);
  return account;
}

/** For app pages: guests are fine; a half-finished sign-in is sent back to its next step. */
export async function accountOrGuest(): Promise<Account | null> {
  const account = await loadAccount().catch(() => null);
  if (!account) return null;
  const now = await currentStep(account);
  if (now !== "finish") redirect(STEP_PATH[now]);
  return account;
}
