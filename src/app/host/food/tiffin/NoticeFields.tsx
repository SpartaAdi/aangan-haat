import { DateField } from "@/components/aangan/DateField";
import { SafeForm } from "@/components/aangan/KeepForm";
import type { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { input, label } from "../ui";

type T = Awaited<ReturnType<typeof getTranslations<"food">>>;

/** Skip (one date) or pause (from–to). Shared by the seller here and the subscriber in My classes. */
export function NoticeFields({ action, subs, today, t, submit }: { action: (f: FormData) => Promise<void>; subs: { id: string; name: string }[]; today: string; t: T; submit: string }) {
  return (
    <SafeForm action={action} failed={t("tiffinErr.save")} className="mt-3 space-y-3" data-testid="notice-form">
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
          <label key={k} className="pressable inline-flex min-h-11 items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 text-body text-ink">
            <input type="radio" name="kind" value={k} defaultChecked={k === "skip"} className="size-5 accent-brand" data-testid={`notice-${k}`} />
            {k === "skip" ? t("kindSkip") : t("kindPause")}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <DateField name="from" label={t("noticeFrom")} labelClassName={label} required min={today} data-testid="notice-from" />
        <DateField name="to" label={t("noticeTo")} labelClassName={label} min={today} data-testid="notice-to" />
      </div>
      <Button type="submit" className="w-full" data-testid="notice-save">
        {submit}
      </Button>
    </SafeForm>
  );
}
