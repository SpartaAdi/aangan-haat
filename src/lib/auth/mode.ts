import "server-only";
import { redirect } from "next/navigation";
import { loadAccount } from "@/lib/auth/account";
import { hasHostToday } from "@/lib/host/load";

/**
 * S9b · the screen always matches the mode its bottom bar shows. The mode itself lives in one place, `profile.last_mode`
 * (Profile → Switch to … view), read once per request with the account.
 *
 * Host-only daily screens (Today and its tiles: attendance, fees, message) in resident view → Home with the resident bar.
 * The host's page screens (/host, its photos, batches …) stay open in resident view: Profile → "Your page" leads there.
 */
export async function requireHostView(): Promise<void> {
  const account = await loadAccount().catch(() => null);
  if (account && account.profile.last_mode !== "host") redirect("/");
}

/** A resident tab's main screen (Saved, My activities) in host view with a page that has a Today → host Today with the host bar. */
export async function leaveIfHostView(): Promise<void> {
  const account = await loadAccount().catch(() => null);
  if (account && (await hasHostToday(account.profile.last_mode))) redirect("/host/today");
}
