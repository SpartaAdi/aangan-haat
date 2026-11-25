// Browser error reporting. Sentry's SDK loads after the page is interactive, and only if a DSN is set.
import { sentryOptions } from "@/lib/adapters/errors";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn && typeof window !== "undefined") {
  const start = () =>
    void import("@sentry/nextjs").then((Sentry) =>
      Sentry.init(sentryOptions(dsn)),
    );
  if ("requestIdleCallback" in window) window.requestIdleCallback(start);
  else setTimeout(start, 2000);
}
