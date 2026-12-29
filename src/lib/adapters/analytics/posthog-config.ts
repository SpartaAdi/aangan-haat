/**
 * PostHog's locked-down settings and the before_send filter. Loaded only together with posthog-js (after the phone
 * is idle), so none of this ships with a screen's first load (S8 · keeps shared JS flat).
 */
import { sanitizePath } from "../privacy";

/**
 * Events we send ourselves. Anything else (PostHog's own automatic events) is dropped before it
 * leaves the phone, whatever is switched on in the PostHog dashboard.
 */
// S6a: "attendance_marked" carries no ids and no counts (properties are dropped for it below).
export const ALLOWED_EVENTS = new Set(["$pageview", "app_installed", "install_prompt", "attendance_marked", "notice_sent", "makeup_added", "push_enabled", "message_sent", "search_done", "demand_sent", "filter_used", "listing_saved", "more_row_tap", "prompt_shown", "help_opened", "fee_marked", "trial_requested", "setup_step", "tool_turned_on"]);
const oneOf = (...a: string[]) => (v: unknown) => a.includes(v as string);
/** A fixed word from our own code ("tips", "host-fees"): letters and hyphens, short. Never typed text or an id. */
const word = (v: unknown) => typeof v === "string" && v.length <= 40 && /^[a-z]+(-[a-z]+)*$/.test(v);
const count = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1000;
/**
 * Events that keep no place (no ids, counts, page) — only PostHog's own technical fields, plus the listed properties
 * when their value passes the check. S6b notice_sent: kind. S8 message_sent: template kind + two counts.
 * S9 search_done: results band + voice; filter_used: the filter group.
 */
const KEEP: Record<string, Record<string, (v: unknown) => boolean>> = {
  attendance_marked: {},
  makeup_added: {},
  push_enabled: {},
  notice_sent: { kind: oneOf("late", "absent", "leave") },
  message_sent: { kind: oneOf("cancel", "time", "holiday", "custom"), n_app: count, n_whatsapp: count },
  // S9: never the search or demand text, ids or paths. Results only as a band; voice as yes/no.
  search_done: { results: oneOf("0", "1-3", "4+"), voice: (v) => typeof v === "boolean" },
  demand_sent: {},
  filter_used: { group: oneOf("age", "day", "time", "price", "seats") },
  listing_saved: {},
  // R1 (E.3): only the row's fixed name. Before, the event also carried the whole page address with its ids.
  more_row_tap: { row: word },
  // R1 (PLAN.md §14): which card asked and the answer; which screen's "Need help?" was opened. Fixed words only.
  prompt_shown: { prompt: oneOf("alerts", "install", "passkey", "tools"), answer: oneOf("shown", "yes", "not_now", "never") },
  help_opened: { screen: word },
  // R2b (PLAN.md §14): how it was paid and on which screen it was marked. Never who, how much or which month.
  fee_marked: { method: oneOf("upi", "cash", "other"), from: oneOf("fees", "today", "card") },
  // R3a (PLAN.md §14): a trial was asked for; the host's page was opened from outside, from inside the app, or we don't
  // know (src/lib/trials/from.ts). Never which page, class, day, person or child.
  trial_requested: { from: oneOf("link", "app", "unknown") },
  // R4a (PLAN.md §14; Aditya's yes to the phrase in Privacy, 28 Dec 2026): which screen of set-up was reached. Never the
  // page, its kind or an answer. The names are those of src/lib/onboarding/setup.ts (a unit test compares them).
  setup_step: { step: oneOf("kind", "basics", "first", "photos", "states", "signin", "flat", "food", "send", "sent") },
  // R4b (PLAN.md §14; Aditya's yes to the phrase in Privacy, 28 Dec 2026): an extra tool was turned on, which one, and from
  // which screen. Never for whom or why. The names are those of src/lib/host/tools.ts (a unit test compares them); a tool
  // behind one of Aangan's own switches is never counted.
  tool_turned_on: {
    tool: oneOf("waitlist", "second_class", "pause_fee", "discounts", "fee_types", "tiffin_list", "special_menu", "poster"),
    // "screen", as in help_opened: "from" is the first day of a child's leave and never leaves the phone.
    screen: oneOf("tools", "batch", "trials", "message", "fees", "card", "extra", "batch-form", "orders", "page", "today"),
  },
};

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

/** R4b: a preview (always at vercel.app) has the live app's key. What a tester does there never counts as the live app. */
export const isPreviewHost = (host: string) => /\.vercel\.app$/i.test(host);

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
      if (!e || !ALLOWED_EVENTS.has(e.event) || isPreviewHost(globalThis.location?.hostname ?? "")) return null;
      e.properties = scrubUrlProps(e.properties);
      const keep = KEEP[e.event];
      if (keep) {
        const p = e.properties;
        e.properties = withoutPlace(p);
        for (const [k, ok] of Object.entries(keep)) if (ok(p[k])) e.properties[k] = p[k];
      }
      return e;
    },
  };
}
