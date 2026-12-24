// Error reports, on the server only (R1 · E.1). Without SENTRY_DSN nothing starts and nothing is sent.
// There is no browser start on purpose: a person's phone never talks to Sentry. Don't add src/instrumentation-client.ts back.
import type { Instrumentation } from "next";
import { sentryOptions } from "@/lib/adapters/errors";

const dsn = process.env.SENTRY_DSN;

export async function register() {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init(sentryOptions(dsn));
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
