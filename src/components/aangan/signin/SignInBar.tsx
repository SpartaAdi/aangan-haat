import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cancelSignIn } from "@/app/signin/actions";
import { LangToggle } from "../LangToggle";
import { StopAsk } from "./StopAsk";

/**
 * Top bar for sign-in steps: back (optional), title, LangToggle. `next`: where Cancel leads when nothing has been remembered yet (the first screen).
 * F3 (A20): `cancel="ask"` is for a new person who has agreed to nothing yet. There Cancel deletes the half-made account,
 * so it asks first ("Stop signing in?", big button "Go on"). `trial`: a trial request waits on the phone and goes too.
 */
export async function SignInBar({ backHref, title, cancel = false, next, trial = false }: { backHref?: string; title?: string; cancel?: boolean | "ask"; next?: string; trial?: boolean }) {
  const t = await getTranslations("common");
  const ts = await getTranslations("signin");
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-1.5 pr-2 pl-4">
        {backHref && (
          <Link href={backHref} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        )}
        {cancel === "ask" && (
          <StopAsk cancel={ts("cancel")} title={ts("stopTitle")} lines={trial ? [ts("stopBody"), ts("stopTrial")] : [ts("stopBody")]} goOn={ts("stopGoOn")}>
            <form action={cancelSignIn} className="mt-1 text-center">
              {next && <input type="hidden" name="next" value={next} />}
              <button type="submit" className="pressable min-h-12 w-full rounded-card px-4 text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="stop-delete">
                {ts("stopDelete")}
              </button>
            </form>
          </StopAsk>
        )}
        {cancel === true && (
          <form action={cancelSignIn}>
            {next && <input type="hidden" name="next" value={next} />}
            <button type="submit" className="pressable -ml-2 min-h-11 rounded-pill px-2 text-body font-semibold text-brand">
              {ts("cancel")}
            </button>
          </form>
        )}
        {title && <p className="min-w-0 flex-1 break-words pt-0.5 font-display text-h2 text-ink">{title}</p>}
        <LangToggle className="ml-auto" />
      </div>
    </header>
  );
}
