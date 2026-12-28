import { headers } from "next/headers";
import { perfOn, settledTrace } from "@/lib/perf/trace";
import { traceJson } from "@/lib/perf/trace-json";

/**
 * S9b · the request's database timings as a hidden JSON block at the end of the page (never on Production).
 * Streams last, inside a Suspense boundary, after the page's own calls have finished, so it never delays the page.
 * Full page loads only: on client navigations and prefetches (`rsc` header) it would hold each response open
 * ~150 ms for nothing, and a prefetch cut off mid-stream by the next tap left a body that never ended (CI, R9).
 */
export async function PerfTrace() {
  if (!perfOn() || (await headers()).get("rsc")) return null;
  const data = await settledTrace();
  return <script type="application/json" id="perf-trace" data-testid="perf-trace" dangerouslySetInnerHTML={{ __html: traceJson(data) }} />;
}
