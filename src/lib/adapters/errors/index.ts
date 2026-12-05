/**
 * ErrorReporter — Sentry behind an interface. Only active when NEXT_PUBLIC_SENTRY_DSN is set.
 * The SDK is imported lazily so it never weighs on first paint, and every event is scrubbed.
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

/** Shared Sentry options for browser and server. */
export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "development",
    tracesSampleRate: 0,
    sendDefaultPii: false,
    // Tap and console breadcrumbs can carry on-screen text (names); drop them.
    beforeBreadcrumb<B extends { category?: string }>(crumb: B): B | null {
      return crumb.category === "ui.click" || crumb.category === "ui.input" || crumb.category === "console" ? null : crumb;
    },
    // Scrub contact details / flat numbers from messages before anything leaves.
    beforeSend<E extends { message?: string; exception?: { values?: Array<{ value?: string }> }; request?: unknown; user?: unknown; extra?: Record<string, unknown> }>(event: E): E {
      if (event.message) event.message = scrubString(event.message);
      // S6a: extra data can carry a child name, a mark, a reason or a date — same scrubber as analytics.
      if (event.extra) event.extra = sanitizeProps(event.extra);
      event.exception?.values?.forEach((v) => {
        if (v.value) v.value = scrubString(v.value);
      });
      delete event.request;
      delete event.user;
      return event;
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
  instance = process.env.NEXT_PUBLIC_SENTRY_DSN ? new SentryErrorReporter() : new FakeErrorReporter();
  return instance;
}
