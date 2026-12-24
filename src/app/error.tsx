"use client";

import { ErrorScreen } from "@/components/aangan/ErrorScreen";

export default function RouteError({ error }: { error: unknown }) {
  return <ErrorScreen error={error} />;
}
