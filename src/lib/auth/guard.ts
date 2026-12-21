import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PATH_HEADER } from "@/lib/perf/speed";
import { currentStep, loadAccount, type Account } from "./account";
import { needsReaccept } from "@/lib/consent";
import { STEP_PATH, safeNext, type FlowStep } from "./flow";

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
  if (now !== "finish") redirect(await stepPath(now));
  return account;
}

/**
 * The step's screen. For S12b's re-accept screen, remember where the person was going (the proxy passes the path,
 * never the query string), so "I agree" puts them back there.
 */
export async function stepPath(step: FlowStep): Promise<string> {
  if (step !== "reaccept") return STEP_PATH[step];
  const here = safeNext((await headers()).get(PATH_HEADER), "/");
  return here === "/" ? STEP_PATH.reaccept : `${STEP_PATH.reaccept}?next=${encodeURIComponent(here)}`;
}

/**
 * S12b · host and admin screens: someone who agreed only to an older wording (draft-1 / pilot-1) sees the
 * "We've updated our terms" screen first. Guests and every other step pass (those screens do their own checks).
 */
export async function blockOldWording(): Promise<Account | null> {
  const account = await loadAccount().catch(() => null);
  if (account && needsReaccept(account.consents)) redirect(await stepPath("reaccept"));
  return account;
}
