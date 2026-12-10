/**
 * AnalyticsAdapter — PostHog behind an interface. ARCHITECTURE.md §5.
 * Loads posthog-js lazily (separate chunk), only when NEXT_PUBLIC_POSTHOG_KEY is set.
 * Autocapture and session recording are OFF: screens can show names, so only explicit,
 * sanitised events leave the phone.
 */
import { sanitizePath, sanitizeProps } from "../privacy";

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
    this.events.push({ event, props: sanitizeProps(props) });
  }
}

/**
 * Events we send ourselves. Anything else (PostHog's own automatic events) is dropped before it
 * leaves the phone, whatever is switched on in the PostHog dashboard.
 */
// S6a: "attendance_marked" carries no ids and no counts (properties are dropped for it below).
export const ALLOWED_EVENTS = new Set(["$pageview", "app_installed", "install_prompt", "attendance_marked", "notice_sent", "makeup_added"]);
/** S6b: the only property notice_sent may carry. */
const NOTICE_KINDS = new Set(["late", "absent", "leave"]);

const URL_KEY = /url|pathname|referr/i;

/** PostHog adds page addresses to every event by itself: ids and dates in them become ":id" (S6a). */
export function scrubUrlProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (typeof v === "string" && URL_KEY.test(k)) {
      try {
        const u = new URL(v);
        out[k] = `${u.origin}${sanitizePath(u.pathname)}`;
      } catch {
        out[k] = sanitizePath(v);
      }
    } else out[k] = v;
  }
  return out;
}

/** attendance_marked: no ids, no counts, not even which page — only PostHog's own technical fields. */
export function withoutPlace(props: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(props ?? {}).filter(([k]) => (k.startsWith("$") || k === "token" || k === "distinct_id") && !/url|path|referr|host|title|search|query/i.test(k)));
}

/** Locked-down PostHog settings. Code wins over the dashboard: no remote scripts, no auto-tracking. */
export function posthogConfig(host: string) {
  return {
    api_host: host,
    // Never download extra scripts (surveys, dead-click tracking, web vitals, toolbar…).
    disable_external_dependency_loading: true,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    rageclick: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    disable_web_experiments: true,
    advanced_disable_flags: true,
    person_profiles: "identified_only" as const,
    persistence: "localStorage" as const,
    ip: false,
    before_send: <E extends { event: string; properties: Record<string, unknown> }>(e: E | null): E | null => {
      if (!e || !ALLOWED_EVENTS.has(e.event)) return null;
      e.properties = scrubUrlProps(e.properties);
      if (e.event === "attendance_marked" || e.event === "makeup_added") e.properties = withoutPlace(e.properties);
      if (e.event === "notice_sent") {
        const kind = e.properties.kind;
        e.properties = withoutPlace(e.properties);
        if (typeof kind === "string" && NOTICE_KINDS.has(kind)) e.properties.kind = kind;
      }
      return e;
    },
  };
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
      this.client = idle.then(() => import("posthog-js")).then(({ default: posthog }) => {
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
    const safe = sanitizeProps(props);
    void this.load().then((p) => p.capture(event, safe));
  }
}

let instance: AnalyticsAdapter | null = null;

export function getAnalytics(): AnalyticsAdapter {
  if (instance) return instance;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
  instance = key && typeof window !== "undefined" ? new PostHogAnalyticsAdapter(key, host) : new FakeAnalyticsAdapter();
  return instance;
}
