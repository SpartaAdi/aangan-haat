/**
 * ErrorReporter — Sentry behind an interface, on the server only. Active only when SENTRY_DSN is set.
 * The SDK is imported lazily, and what leaves is built from an allow-list (R1 · E.1), not cleaned from the original:
 * the text of an error can hold a name or a typed word that no pattern recognises ("Aarav has no parent number"),
 * so it never leaves. What does: the kind of error, the lines of our own code, and the screen's fixed address.
 */
import { scrubString, sanitizeProps } from "../privacy";

export interface ErrorReporter {
  capture(error: unknown, context?: Record<string, unknown>): void;
}

export class FakeErrorReporter implements ErrorReporter {
  readonly captured: Array<{ message: string; context: Record<string, unknown> }> = [];
  capture(error: unknown, context?: Record<string, unknown>) {
    const message = scrubString(error instanceof Error ? error.message : String(error));
    this.captured.push({ message, context: sanitizeProps(context) });
  }
}

/** A line we wrote ourselves from fixed parts (a push service's status and host). The only text that may leave. */
export class ReportLine extends Error {
  override name = "ReportLine";
}

type Frame = { filename?: string; function?: string; module?: string; lineno?: number; colno?: number; in_app?: boolean };
type Exception = { type?: string; value?: string; stacktrace?: { frames?: Frame[] }; mechanism?: { type?: string; handled?: boolean } };
export type ErrorEvent = {
  exception?: { values?: Exception[] };
  contexts?: Record<string, Record<string, unknown> | undefined>;
  extra?: Record<string, unknown>;
  [key: string]: unknown;
};

const word = (v: unknown) => (typeof v === "string" && /^[\w./:[\]() -]{1,120}$/.test(v) ? v : undefined);

/** Everything a report may hold. Anything not named here (address, headers, person, texts, values) stays with us. */
export function safeEvent(event: ErrorEvent, original?: unknown): ErrorEvent {
  const next = event.contexts?.nextjs ?? {};
  const own = original instanceof ReportLine ? scrubString(original.message).slice(0, 200) : undefined;
  const { area, count, keys, subject } = event.extra ?? {};
  return {
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    sdk: event.sdk,
    exception: {
      values: (event.exception?.values ?? []).map((x) => ({
        type: word(x.type) ?? "Error",
        value: own ?? "",
        mechanism: x.mechanism ? { type: word(x.mechanism.type) ?? "generic", handled: x.mechanism.handled } : undefined,
        stacktrace: x.stacktrace?.frames
          ? {
              // No variables, no lines of source: only where in our code it happened.
              frames: x.stacktrace.frames.map((f) => ({ filename: f.filename, function: f.function, module: f.module, lineno: f.lineno, colno: f.colno, in_app: f.in_app })),
            }
          : undefined,
      })),
    },
    // "/host/attendance/[batch]/[date]": the screen's pattern, never the address somebody opened.
    contexts: { nextjs: { router_path: word(next.router_path), route_type: word(next.route_type) } },
    extra: Object.fromEntries(Object.entries({ area: word(area), count: typeof count === "number" ? count : undefined, keys: word(keys), subject: word(subject) }).filter(([, v]) => v !== undefined)),
  };
}

export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "development",
    tracesSampleRate: 0,
    // Replay is a browser thing and there is no browser start; both stay 0 in case somebody adds one.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    sendDefaultPii: false,
    includeLocalVariables: false,
    // The trail before an error holds addresses of database calls (a phone number can be in one).
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    // ProcessSession sends a "session" message with the person's id in it, and that one never passes through beforeSend.
    integrations: <T extends { name: string }>(defaults: T[]) => defaults.filter((i) => i.name !== "ProcessSession"),
    beforeSend<E>(event: E, hint?: { originalException?: unknown }): E {
      return safeEvent(event as ErrorEvent, hint?.originalException) as E;
    },
  };
}

class SentryErrorReporter implements ErrorReporter {
  capture(error: unknown, context?: Record<string, unknown>) {
    void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error, { extra: sanitizeProps(context) }));
  }
}

let instance: ErrorReporter | null = null;

export function getErrorReporter(): ErrorReporter {
  if (instance) return instance;
  instance = process.env.SENTRY_DSN ? new SentryErrorReporter() : new FakeErrorReporter();
  return instance;
}
