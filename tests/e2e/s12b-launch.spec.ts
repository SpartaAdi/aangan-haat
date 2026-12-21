import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "./fixtures";
import { cspFrom, ENFORCED } from "./csp-helpers";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * S12b · launch hardening on the phone: a host whose page went live before the Host Agreement existed ticks it once
 * on the next open of host screens (resident screens untouched); the Content-Security-Policy (Report-Only) header is
 * on every page with a fresh nonce that Next.js's own scripts carry; /api/csp-report counts directive + host only.
 */
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();

async function signedIn(context: BrowserContext, page: Page, baseURL: string): Promise<string> {
  await returning(context, baseURL);
  const mobile = randomMobile();
  await page.goto("/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, "Meera", "S");
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  return sql(`select id from public.profile where phone = '91${mobile}'`);
}

test.describe("S12b · Host Agreement for hosts already live", { tag: "@critical" }, () => {
  test.skip(!hasLocalSupabase, "needs the local Supabase");

  test("a page live since before S12b: host screens ask for the tick once; resident screens don't; then it's gone", async ({ page, context, baseURL }) => {
    const id = await signedIn(context, page, baseURL!);
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2') where id = '${id}'`);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
         values ('${id}', 'class', 'dance', 'Old Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.', now(), 'live', now() - interval '30 days')`);
    // Resident screens: no change.
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/profile$/);
    // Host screens: the one-time screen, then back where she was going.
    await page.goto("/host/fees");
    await expect(page).toHaveURL(/\/host\/agreement\?next=%2Fhost%2Ffees$/);
    await expect(page.getByTestId("host-agreement-lines").getByRole("listitem")).toHaveCount(6);
    await expect(page.getByRole("link", { name: "Read the full Host Agreement" })).toHaveAttribute("href", "/host-agreement?from=host");
    await page.getByTestId("host-agreement-tick").check();
    await page.getByTestId("host-agreement-continue").click();
    await expect(page).toHaveURL(/\/host\/fees$/);
    expect(sql(`select version || '|' || locale from public.host_agreement_acceptance where profile_id = '${id}'`)).toBe("launch-1|en");
    expect(sql(`select count(*) from public.audit_log where action = 'host_agreement.accepted' and target = 'profile:${id}'`)).toBe("1");
    await page.goto("/host");
    await expect(page).toHaveURL(/\/host$/);
  });
});

// S12c: the header is Content-Security-Policy when the server runs with CSP_ENFORCE=1 (CI), else Report-Only.
test.describe("S12b · security header", { tag: "@critical" }, () => {
  test("every page carries a fresh nonce that Next.js's scripts use; the offline page has its own policy", async ({ page, baseURL }) => {
    const first = await page.goto("/terms");
    const { header, policy } = cspFrom(first!.headers());
    expect(header).toBe(ENFORCED ? "enforce" : "report-only");
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce, "nonce in the policy").toBeTruthy();
    for (const d of ["'strict-dynamic'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'", "report-uri /api/csp-report"]) expect(policy).toContain(d);
    expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
    // Next.js's own inline scripts carry this request's nonce.
    const stamped = await page.locator(`script[nonce]`).count();
    expect(stamped).toBeGreaterThan(0);
    const second = await page.request.get(`${baseURL}/terms`);
    expect(cspFrom(second.headers()).policy).not.toContain(nonce!);
    // Pre-rendered offline page: no nonce, inline scripts from this site only.
    const offline = await page.request.get(`${baseURL}/~offline`);
    expect(cspFrom(offline.headers()).policy).toContain("script-src 'self' 'unsafe-inline'");
  });

  test("/api/csp-report answers 204 to anything and keeps only directive + host", async ({ request, baseURL }) => {
    test.skip(!hasLocalSupabase, "needs the local Supabase");
    const host = `t${Date.now()}.csp-test.invalid`;
    const legacy = { "csp-report": { "effective-directive": "script-src-elem", "blocked-uri": `https://${host}/x.js?phone=919876543210` } };
    expect((await request.post(`${baseURL}/api/csp-report`, { data: legacy, headers: { "content-type": "application/csp-report" } })).status()).toBe(204);
    const modern = [{ type: "csp-violation", body: { effectiveDirective: "script-src-elem", blockedURL: `https://${host}/y.js` } }];
    expect((await request.post(`${baseURL}/api/csp-report`, { data: modern, headers: { "content-type": "application/reports+json" } })).status()).toBe(204);
    expect((await request.post(`${baseURL}/api/csp-report`, { data: "not json", headers: { "content-type": "text/plain" } })).status()).toBe(204);
    expect(sql(`select directive || '|' || blocked_host || '|' || n from private.csp_report_count where blocked_host = '${host}'`)).toBe(`script-src-elem|${host}|2`);
    expect(sql(`select count(*) from private.csp_report_count where blocked_host like '%919876543210%'`)).toBe("0");
  });
});
