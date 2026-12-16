import type { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { input, label } from "../ui";

type T = Awaited<ReturnType<typeof getTranslations<"food">>>;

/** Skip (one date) or pause (from–to). Shared by the seller here and the subscriber in My activities. */
export function NoticeFields({ action, subs, today, t, submit }: { action: (f: FormData) => Promise<void>; subs: { id: string; name: string }[]; today: string; t: T; submit: string }) {
  return (
    <form action={action} className="mt-3 space-y-3" data-testid="notice-form">
      {subs.length === 1 ? (
        <input type="hidden" name="sub" value={subs[0]!.id} />
      ) : (
        <label className="block space-y-1">
          <span className={label}>{t("noticeWho")}</span>
          <select name="sub" className={input} data-testid="notice-sub">
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="flex flex-wrap gap-2">
        {(["skip", "pause"] as const).map((k) => (
          <label key={k} className="pressable inline-flex min-h-11 items-center gap-2 rounded-chip border-[1.5px] border-ink-3/40 px-3 text-body text-ink">
            <input type="radio" name="kind" value={k} defaultChecked={k === "skip"} className="size-5 accent-brand" data-testid={`notice-${k}`} />
            {k === "skip" ? t("kindSkip") : t("kindPause")}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <label className="block space-y-1">
          <span className={label}>{t("noticeFrom")}</span>
          <input type="date" name="from" required min={today} className={input} data-testid="notice-from" />
        </label>
        <label className="block space-y-1">
          <span className={label}>{t("noticeTo")}</span>
          <input type="date" name="to" min={today} className={input} data-testid="notice-to" />
        </label>
      </div>
      <Button type="submit" className="w-full" data-testid="notice-save">
        {submit}
      </Button>
    </form>
  );
}
