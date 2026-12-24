"use client";

/** Inside the bar: a broken screen still leaves the tabs to walk on. */

import { ErrorScreen } from "@/components/aangan/ErrorScreen";

export default function RouteError({ error }: { error: unknown }) {
  return <ErrorScreen error={error} />;
}
