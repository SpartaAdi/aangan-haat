// Server-side error reporting (Node and Edge). No-op without NEXT_PUBLIC_SENTRY_DSN.
import type { Instrumentation } from "next";
import { sentryOptions } from "@/lib/adapters/errors";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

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
