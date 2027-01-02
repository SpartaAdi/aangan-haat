import { withWords } from "@/i18n/words";
import { redirect } from "next/navigation";
import { currentStep, loadAccount } from "@/lib/auth/account";
import { STEP_PATH } from "@/lib/auth/flow";

/** Sends a freshly signed-in person to their next step (used after Google). */
async function Continue() {
  const account = await loadAccount();
  redirect(account ? STEP_PATH[await currentStep(account)] : "/signin");
}

export default withWords("app/signin/continue/page", Continue);
