import { stepOf } from "@/lib/onboarding/setup";
import { setupSignIn } from "@/lib/onboarding/setup-path";
import { SetupSteps } from "./SetupSteps";

/** R4a · Signing in on the way to a new page is one step of set-up: the same "Step 6 of 8" stands on top. */
export function SetupSignIn({ next }: { next: string }) {
  const road = setupSignIn(next);
  if (!road) return null;
  const { step, total } = stepOf("signin", road.type, { guest: true, flat: true });
  return <SetupSteps screen="signin" step={step} total={total} />;
}
