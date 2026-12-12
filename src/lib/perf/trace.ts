import "server-only";
import { cache } from "react";

/**
 * S9b · request timing, so speed work starts from numbers (scripts/perf/measure.mjs reads them).
 * On everywhere except Production (local, CI, previews); PERF_TRACE=1 forces it on, PERF_TRACE=0 off.
 * Records names and milliseconds only: the database function or table, never parameters, rows or people.
 */
export function perfOn(): boolean {
  if (process.env.PERF_TRACE === "1") return true;
  if (process.env.PERF_TRACE === "0") return false;
  return process.env.VERCEL_ENV !== "production";
}

export type Call = { name: string; start: number; ms: number; status: number };
type Trace = { t0: number; calls: Call[]; inflight: number; lastEnd: number };

// One per server instance: tells a cold start (first request) from a warm one.
const bootedAt = performance.now();
let served = 0;

/** This request's trace (React cache = one per server render). */
export const requestTrace = cache((): Trace & { nth: number; instanceAgeMs: number } => {
  served += 1;
  const t0 = performance.now();
  return { t0, calls: [], inflight: 0, lastEnd: t0, nth: served, instanceAgeMs: Math.round(t0 - bootedAt) };
});

/** "rpc/feed_live", "profile", "auth/token" … from a Supabase URL: the path only, never the query string. */
export function callName(url: string): string {
  try {
    const { pathname } = new URL(url);
    const rest = pathname.match(/\/rest\/v1\/(.+)$/);
    if (rest?.[1]) return rest[1];
    const auth = pathname.match(/\/auth\/v1\/(.+)$/);
    if (auth?.[1]) return `auth/${auth[1]}`;
    const storage = pathname.match(/\/storage\/v1\/([^/]+)/);
    return storage ? `storage/${storage[1]}` : pathname.slice(0, 40);
  } catch {
    return "?";
  }
}

/** fetch for the Supabase client: times each call into this request's trace. */
export const tracedFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  let trace: ReturnType<typeof requestTrace> | null = null;
  try {
    trace = requestTrace();
  } catch {
    trace = null; // outside a render (proxy, route handler): nothing to record into
  }
  const start = performance.now();
  if (trace) trace.inflight += 1;
  try {
    const res = await fetch(input, init);
    if (trace) trace.calls.push({ name: callName(url), start: Math.round(start - trace.t0), ms: Math.round(performance.now() - start), status: res.status });
    return res;
  } finally {
    if (trace) {
      trace.inflight -= 1;
      trace.lastEnd = performance.now();
    }
  }
};

/** How many calls ran one after another: calls that overlap in time count as one wave. */
export function waves(calls: Pick<Call, "start" | "ms">[]): number {
  const sorted = [...calls].sort((a, b) => a.start - b.start);
  let n = 0;
  let end = -Infinity;
  for (const c of sorted) {
    if (c.start >= end) {
      n += 1;
      end = c.start + c.ms;
    } else end = Math.max(end, c.start + c.ms);
  }
  return n;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The request's trace once no call has been running for 150 ms (components start their calls at different times). */
export async function settledTrace() {
  const trace = requestTrace();
  for (let waited = 0; waited < 15_000; waited += 25) {
    await sleep(25);
    if (trace.inflight === 0 && performance.now() - trace.lastEnd > 150) break;
  }
  const calls = [...trace.calls].sort((a, b) => a.start - b.start);
  const dbMs = calls.length ? Math.max(...calls.map((c) => c.start + c.ms)) : 0;
  return { db: calls.length, waves: waves(calls), dbMs, nth: trace.nth, instanceAgeMs: trace.instanceAgeMs, calls };
}
