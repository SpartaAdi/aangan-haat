import { Bell, BellOff } from "lucide-react";
import { setFollow } from "@/app/p/follow-actions";

/**
 * S11a Part F · Follow a kitchen: one form, no client JS. Following → one alert when she posts a festive / weekly
 * menu or taps "Tell followers" (≤ 1 a day, only with alerts on). Nobody but the follower sees who follows.
 */
export function FollowButton({ business, code, following, labels }: { business: string; code: string; following: boolean; labels: { follow: string; following: string; unfollow: string; note: string } }) {
  return (
    <form action={setFollow} className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="follow" data-state={following ? "on" : "off"}>
      <input type="hidden" name="business" value={business} />
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="on" value={following ? "0" : "1"} />
      {following ? (
        <>
          <span className="inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-success-ink">
            <Bell className="size-5 shrink-0" aria-hidden />
            {labels.following}
          </span>
          <button type="submit" className="pressable inline-flex min-h-11 items-center gap-1.5 px-1 text-body font-semibold text-brand underline underline-offset-4" data-testid="unfollow">
            <BellOff className="size-4 shrink-0" aria-hidden />
            {labels.unfollow}
          </button>
        </>
      ) : (
        <button type="submit" className="pressable inline-flex min-h-11 items-center gap-2 rounded-chip border-[1.5px] border-brand/40 bg-surface px-4 text-body font-semibold text-brand" data-testid="follow-btn">
          <Bell className="size-5 shrink-0" aria-hidden />
          {labels.follow}
        </button>
      )}
      <span className="basis-full text-small text-ink-2">{labels.note}</span>
    </form>
  );
}
