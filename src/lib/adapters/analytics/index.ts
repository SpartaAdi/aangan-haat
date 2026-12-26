/**
 * AnalyticsAdapter — PostHog behind an interface. ARCHITECTURE.md §5.
 * Loads posthog-js lazily (separate chunk), only when NEXT_PUBLIC_POSTHOG_KEY is set.
 * Autocapture and session recording are OFF: screens can show names, so only explicit,
 * sanitised events leave the phone.
 */
import { eventProps, sanitizePath } from "../privacy";

export interface AnalyticsAdapter {
  page(path: string): void;
  track(event: string, props?: Record<string, unknown>): void;
}

export class FakeAnalyticsAdapter implements AnalyticsAdapter {
  readonly events: Array<{ event: string; props: Record<string, unknown> }> = [];
  page(path: string) {
    this.events.push({ event: "$pageview", props: { path: sanitizePath(path) } });
  }
  track(event: string, props?: Record<string, unknown>) {
    this.events.push({ event, props: eventProps(event, props) });
  }
}

type PostHogLike = { capture: (event: string, props?: Record<string, unknown>) => void };

export class PostHogAnalyticsAdapter implements AnalyticsAdapter {
  private client: Promise<PostHogLike> | null = null;
  constructor(
    private readonly key: string,
    private readonly host: string,
  ) {}

  private load(): Promise<PostHogLike> {
    if (!this.client) {
      // Wait for the phone to be idle so analytics never competes with first paint.
      const idle = new Promise<void>((resolve) =>
        "requestIdleCallback" in window ? window.requestIdleCallback(() => resolve(), { timeout: 4000 }) : setTimeout(resolve, 2000),
      );
      // The locked-down settings travel with posthog-js (one lazy chunk), not with every screen.
      // S9d: the slim build (same library, ~54 KB gz instead of ~119): it leaves out autocapture, replay, surveys,
      // flags, toolbar etc., which posthogConfig turns off anyway. Events sent are unchanged (scripts/perf/posthog-check.mjs).
      this.client = idle.then(() => Promise.all([import("posthog-js/dist/module.slim"), import("./posthog-config")])).then(([{ default: posthog }, { posthogConfig }]) => {
        posthog.init(this.key, posthogConfig(this.host));
        return posthog;
      });
    }
    return this.client;
  }

  page(path: string) {
    const safe = sanitizePath(path);
    void this.load().then((p) => p.capture("$pageview", { $current_url: safe, $pathname: safe }));
  }

  track(event: string, props?: Record<string, unknown>) {
    const safe = eventProps(event, props);
    void this.load().then((p) => p.capture(event, safe));
  }
}

/** No key (local, tests, previews without one): nothing is sent and nothing is kept. */
const none: AnalyticsAdapter = { page() {}, track() {} };
let instance: AnalyticsAdapter | null = null;

export function getAnalytics(): AnalyticsAdapter {
  if (instance) return instance;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
  instance = key && typeof window !== "undefined" ? new PostHogAnalyticsAdapter(key, host) : none;
  return instance;
}
