// S2b Step 0 spike: prove Supabase passkeys work with the WebAuthn ceremony split
// between our server (supabase-js, as in a Server Action) and a browser with NO Supabase code.
// Run against local Supabase (config.toml [auth.passkey] + [auth.webauthn], rp_id localhost):
//   node scripts/passkey-spike.mjs
// Uses Playwright Chromium's virtual authenticator. Dev-only; never shipped.
import http from "node:http";
import { execSync } from "node:child_process";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "@playwright/test";

const env = Object.fromEntries(
  execSync("supabase status -o env", { encoding: "utf8" })
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const URL_ = env.API_URL;
const PUB = env.PUBLISHABLE_KEY;
const SECRET = env.SECRET_KEY;
const admin = createClient(URL_, SECRET, { auth: { persistSession: false } });
const PORT = 3100;

// --- "server": one cookie jar per browser, Supabase only here (stands in for Server Actions) ---
const jar = new Map();
const cookieLog = [];
function serverClient() {
  return createServerClient(URL_, PUB, {
    cookieOptions: { httpOnly: true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => {
        for (const { name, value, options } of list) {
          cookieLog.push({ name, httpOnly: options?.httpOnly, cleared: value === "" });
          if (value === "") jar.delete(name);
          else jar.set(name, value);
        }
      },
    },
    auth: { flowType: "pkce" },
  });
}
const challengeIds = new Map(); // kept server-side; the browser never sees Supabase IDs it doesn't need

const handlers = {
  async "reg/start"() {
    const { data, error } = await serverClient().auth.passkey.startRegistration();
    if (error) return { error: { code: error.code, status: error.status, message: error.message } };
    challengeIds.set("reg", data.challenge_id);
    return { options: data.options };
  },
  async "reg/verify"(body) {
    const { data, error } = await serverClient().auth.passkey.verifyRegistration({
      challengeId: challengeIds.get("reg"),
      credential: body.credential,
    });
    if (error) return { error: { code: error.code, status: error.status, message: error.message } };
    return { ok: true, passkey: data };
  },
  async "auth/start"() {
    const { data, error } = await serverClient().auth.passkey.startAuthentication();
    if (error) return { error: { code: error.code, status: error.status, message: error.message } };
    challengeIds.set("auth", data.challenge_id);
    return { options: data.options };
  },
  async "auth/verify"(body) {
    const { data, error } = await serverClient().auth.passkey.verifyAuthentication({
      challengeId: challengeIds.get("auth"),
      credential: body.credential,
    });
    if (error) return { error: { code: error.code, status: error.status, message: error.message } };
    const claims = JSON.parse(Buffer.from(data.session.access_token.split(".")[1], "base64url"));
    return { ok: true, userId: data.user?.id, amr: claims.amr, aal: claims.aal };
  },
  async list() {
    const { data, error } = await serverClient().auth.passkey.list();
    return error ? { error: { code: error.code, message: error.message } } : { passkeys: data };
  },
};

// --- "browser": plain WebAuthn, no libraries, no Supabase ---
const PAGE = `<!doctype html><meta charset=utf-8><title>spike</title><script>
const b64u = { dec: (s) => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/') + '==='.slice((s.length+3)%4)), c => c.charCodeAt(0)).buffer,
               enc: (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'') };
const call = async (p, body) => (await fetch('/api/' + p, { method: 'POST', body: JSON.stringify(body ?? {}) })).json();
window.register = async () => {
  const s = await call('reg/start'); if (s.error) return s;
  const o = s.options; const pk = { ...o, challenge: b64u.dec(o.challenge), user: { ...o.user, id: b64u.dec(o.user.id) },
    excludeCredentials: (o.excludeCredentials || []).map(c => ({ ...c, id: b64u.dec(c.id) })) };
  let c; try { c = await navigator.credentials.create({ publicKey: pk }); } catch (e) { return { browserError: e.name }; }
  const credential = { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment,
    clientExtensionResults: c.getClientExtensionResults(),
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), attestationObject: b64u.enc(c.response.attestationObject),
      transports: c.response.getTransports ? c.response.getTransports() : [] } };
  return call('reg/verify', { credential });
};
window.signin = async () => {
  const s = await call('auth/start'); if (s.error) return s;
  const o = s.options; const pk = { ...o, challenge: b64u.dec(o.challenge), allowCredentials: (o.allowCredentials || []).map(c => ({ ...c, id: b64u.dec(c.id) })) };
  let c; try { c = await navigator.credentials.get({ publicKey: pk }); } catch (e) { return { browserError: e.name }; }
  const credential = { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment,
    clientExtensionResults: c.getClientExtensionResults(),
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), authenticatorData: b64u.enc(c.response.authenticatorData),
      signature: b64u.enc(c.response.signature), userHandle: c.response.userHandle ? b64u.enc(c.response.userHandle) : null } };
  return call('auth/verify', { credential });
};
</script>`;

const server = http.createServer(async (req, res) => {
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  const key = req.url.replace("/api/", "");
  let body = "";
  for await (const chunk of req) body += chunk;
  const out = await handlers[key](body ? JSON.parse(body) : {});
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(out));
});
await new Promise((r) => server.listen(PORT, "localhost", r));

// --- sessions for the test users (server-side, like our existing sign-in flows) ---
async function signInPhone(phone) {
  jar.clear();
  const sb = serverClient();
  let r = await sb.auth.signInWithOtp({ phone });
  if (r.error) throw r.error;
  r = await sb.auth.verifyOtp({ phone, token: "123456", type: "sms" });
  if (r.error) throw r.error;
  return r.data.user;
}
async function signInViaMagicLink(email) {
  jar.clear();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  const r = await serverClient().auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
  if (r.error) throw r.error;
  return r.data.user;
}
async function sql(q) {
  return execSync(`psql "${env.DB_URL}" -At -c ${JSON.stringify(q)}`, { encoding: "utf8" }).trim();
}

const browser = await chromium.launch();
async function freshPage() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  await page.goto(`http://localhost:${PORT}/`);
  return { ctx, page, cdp, authenticatorId };
}
const out = {};
const log = (k, v) => { out[k] = v; console.log(k, JSON.stringify(v)); };

try {
  // (b) phone-only user: register → sign out → sign in with passkey (no session)
  const phoneUser = await signInPhone("919999900005");
  log("phoneUser.identities", phoneUser.identities?.map((i) => i.provider));
  let p = await freshPage();
  log("b.register", await p.page.evaluate(() => window.register()));
  log("b.list", await handlers.list());
  jar.clear(); // signed out: no cookies on the server side
  cookieLog.length = 0;
  const signin = await p.page.evaluate(() => window.signin());
  log("b.signin", { ...signin, sameUser: signin.userId === phoneUser.id, userId: undefined });
  log("b.cookiesSetBySsr", cookieLog);
  // Cancel: user dismisses the prompt → browser NotAllowedError, server untouched
  await p.cdp.send("WebAuthn.setUserVerified", { authenticatorId: p.authenticatorId, isUserVerified: false });
  jar.clear();
  log("b.signinUserVerificationFailed", await p.page.evaluate(() => window.signin()));
  // credential_not_found: passkey deleted on the server but still on the device
  await p.cdp.send("WebAuthn.setUserVerified", { authenticatorId: p.authenticatorId, isUserVerified: true });
  await sql(`delete from auth.webauthn_credentials where user_id = '${phoneUser.id}'`);
  jar.clear();
  log("b.signinAfterServerDelete", await p.page.evaluate(() => window.signin()));
  await p.ctx.close();

  // (a) Google (OAuth) user, not SAML SSO: identity provider = google, is_sso_user = false
  const email = `spike-google-${Date.now()}@example.com`;
  const { data: cu } = await admin.auth.admin.createUser({ email, email_confirm: true });
  const gid = cu.user.id;
  await sql(`update auth.users set raw_app_meta_data = '{"provider":"google","providers":["google"]}' where id = '${gid}'`);
  await sql(`delete from auth.identities where user_id = '${gid}'`);
  await sql(`insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) values ('g-${Date.now()}', '${gid}', '{"sub":"g","email":"${email}","email_verified":true}', 'google', now(), now())`);
  const gUser = await signInViaMagicLink(email);
  log("a.identities", gUser.identities?.map((i) => i.provider));
  log("a.is_sso_user", await sql(`select is_sso_user from auth.users where id = '${gid}'`));
  p = await freshPage();
  log("a.register", await p.page.evaluate(() => window.register()));
  // Same user flagged as SAML SSO → expected refusal
  await sql(`update auth.users set is_sso_user = true where id = '${gid}'`);
  log("a.registerWhenSsoFlag", await p.page.evaluate(() => window.register()));
  await sql(`update auth.users set is_sso_user = false where id = '${gid}'`);

  // (c) per-account maximum: keep adding until refused (one already registered above)
  let n = 1;
  let last;
  for (; n < 15; n++) {
    // a different device each time (one authenticator can hold only one passkey per account)
    await p.cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId: p.authenticatorId });
    ({ authenticatorId: p.authenticatorId } = await p.cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    }));
    last = await p.page.evaluate(() => window.register());
    if (!last.ok) break;
  }
  log("c.maxReachedAfter", { registered: n, refusal: last });
  await p.ctx.close();

  // Logged out: start registration must be refused
  jar.clear();
  p = await freshPage();
  log("loggedOut.registerStart", await handlers["reg/start"]());
  await p.ctx.close();
} finally {
  await browser.close();
  server.close();
}
