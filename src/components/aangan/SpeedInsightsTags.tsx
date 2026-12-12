import { SPEED_INSIGHTS_INLINE, SPEED_INSIGHTS_SRC } from "@/lib/perf/speed";

/**
 * S9c Part 0: Vercel Speed Insights as two plain script tags (server-rendered; no client component, no app JS).
 * The first sets up Vercel's queue and the privacy filter; the second is Vercel's own script, `defer` (after paint).
 */
export function SpeedInsightsTags() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SPEED_INSIGHTS_INLINE }} />
      <script defer src={SPEED_INSIGHTS_SRC} data-sdkn="@vercel/speed-insights/next" data-sdkv="2.1.1" />
    </>
  );
}
