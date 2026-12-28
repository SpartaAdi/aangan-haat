"use server";

import { redirect } from "next/navigation";
import { publishPage } from "./actions";

/**
 * R4a · "Go live": one tap, no script needed. The database asks everything again (business_publish); a second tap finds
 * the page live and changes nothing. Then the same screen again, with one next step: Share.
 */
export async function goLive(form: FormData): Promise<void> {
  const id = String(form.get("page") ?? "");
  const on = form.get("on") === "page" ? "/host" : "/host/today";
  const r = /^[0-9a-f-]{36}$/i.test(id) ? await publishPage(id) : ({ ok: false, problem: "failed" } as const);
  if (r.ok) redirect(`${on}?live=${id}`);
  // The Host Agreement changed since it was sent: read it, tick, and back here.
  if (r.problem === "agreement") redirect(`/host/agreement?next=${on}`);
  redirect(`${on}?oops=${r.problem}`);
}
