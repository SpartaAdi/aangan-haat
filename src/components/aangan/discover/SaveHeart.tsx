import { Bookmark } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { saveToggle } from "@/app/(resident)/discover-actions";
import { loadSavedIds } from "@/lib/discovery/load";

/** The Save heart on a public page: a plain form (no JS). Guests go through sign-in and land on Saved with it saved. */
export async function SaveHeart({ id, code, signedIn, back }: { id: string; code: string; signedIn: boolean; back: string }) {
  const [tl, saved] = await Promise.all([getTranslations("listing"), loadSavedIds(signedIn)]);
  const on = saved.has(id);
  return (
    <form action={saveToggle} className="shrink-0">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="back" value={back} />
      <button
        type="submit"
        aria-pressed={on}
        aria-label={on ? tl("saved") : tl("save")}
        data-testid="page-save"
        className="pressable grid size-11 place-items-center rounded-pill border border-line bg-surface text-ink"
      >
        <Bookmark className={on ? "size-5 fill-brand text-brand" : "size-5"} aria-hidden />
      </button>
    </form>
  );
}
