import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import QRCode from "qrcode";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, returning, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";

/**
 * S4b · QR code + printable poster + open counts — against the LOCAL Supabase.
 * The QR holds exactly /p/<code>?s=qr (no name part, level Q, quiet zone 4). The poster is ONE A5 page in
 * English and Hindi with the longest allowed name (60 characters, SAMPLE), never shows a phone or flat,
 * and previews carry "Preview — don't print". ?s=qr / ?s=wa are counted once per phone per day, then
 * removed from the address bar; the host's own visits don't count; Your page shows the 7-day numbers.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("bad uuid");
  return v;
};

// SAMPLE names at the database maximum (60 characters) — test data only, never shown in production.
const LONG_EN = "SAMPLE Kathak, Bharatanatyam and Bollywood Dance for Kids B2";
const LONG_HI = "SAMPLE कथक, भरतनाट्यम, बॉलीवुड डांस क्लास छोटे बच्चों के लिए";
const SHORT = "SAMPLE Priya's Art Club";

/** Number of pages in a PDF (each page object is "/Type /Page", the tree root is "/Type /Pages"). */
function pdfPages(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
}
function pdfSize(pdf: Buffer): [number, number] {
  const m = pdf.toString("latin1").match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

async function newHost(browser: Browser, baseURL: string, locale: "en" | "hi" = "en") {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, "Priya", "Sharma", true, { locale });
}

let host: { context: BrowserContext; page: Page; mobile: string; id: string };
let businessId = "";
let code = "";

test.describe("S4b · poster + QR", () => {
  test("not live yet → no poster, no QR download", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    host = await newHost(browser, baseURL!);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', '${LONG_EN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Kathak for children, small groups, every week.', 'Mon, Wed · 4:30 PM') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);
    await host.page.goto("/host/poster");
    await expect(host.page.getByTestId("poster-not-live")).toBeVisible();
    expect((await host.page.request.get("/host/qr?format=png")).status()).toBe(404);
  });

  test("live → Your page has Poster + 0 / 0 opens; QR holds exactly /p/<code>?s=qr", async ({ baseURL }) => {
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    // S10d Part E: discounts / poster now sit behind Profile › Advanced features (Off for a new host); this test uses it.
    sql(`insert into public.profile_feature (profile_id, feature, enabled) values ('${host.id}', 'poster', true) on conflict do nothing`);
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("page-opens")).toContainText("Opens in the last 7 days");
    await expect(p.getByTestId("page-opens")).toContainText("0");
    await p.getByTestId("poster-link").click();
    await p.waitForURL("**/host/poster");
    await expect(p.getByTestId("poster")).toBeVisible();

    const target = `${baseURL!.replace(/\/+$/, "")}/p/${code}?s=qr`;
    const options = { errorCorrectionLevel: "Q", margin: 4, color: { dark: "#1E1A2Bff", light: "#ffffffff" } } as const;
    // Same encoder, same options → identical SVG proves the poster encodes exactly this address.
    const expected = await QRCode.toString(target, { ...options, type: "svg" });
    // Compare the module pattern (the browser re-serialises "/>" as "></path>").
    const modules = (svgText: string) => svgText.match(/stroke="#1E1A2B" d="([^"]+)"/)?.[1];
    expect(modules(expected)).toBeTruthy();
    expect(modules(await p.getByTestId("poster-qr").innerHTML())).toBe(modules(expected));
    expect(target).toMatch(new RegExp(`/p/${code}\\?s=qr$`)); // never the name part

    const png = await p.request.get("/host/qr?format=png");
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toBe("image/png");
    expect(png.headers()["content-disposition"]).toContain(`aangan-${code}-qr.png`);
    const svg = await p.request.get("/host/qr?format=svg");
    expect(await svg.text()).toBe(expected);
    // Logged out: nothing.
    const guest = await p.context().browser()!.newContext();
    const out = await guest.request.get(`${baseURL}/host/qr?format=png`, { maxRedirects: 0 });
    expect(out.headers()["content-type"] ?? "").not.toContain("image/png");
    await guest.close();
  });

  test("poster: no phone, no flat, no surname; preview mark; 3 cm+ QR; fits at A5", async () => {
    const p = host.page;
    await p.goto("/host/poster?lang=en");
    const poster = p.getByTestId("poster");
    const text = await poster.innerText();
    expect(text).toContain(LONG_EN);
    expect(text).toContain("Tower B2");
    expect(text).toContain("Scan to see the page");
    expect(text).not.toContain("102");
    expect(text).not.toContain(digits(host.mobile).slice(-4));
    expect(text).not.toContain("Sharma");
    await expect(p.getByTestId("poster-preview-mark")).toBeVisible(); // not Production
    await expect(p.getByTestId("poster-preview-warn")).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  // Worst case: "Other" category at its 40-character maximum + the longest Hindi name.
  const OTHER_HI = "SAMPLE हाथ से बने मिट्टी के दीये, रंगोली";
  for (const [lang, name, other] of [
    ["en", LONG_EN, null],
    ["hi", LONG_HI, null],
    ["en", SHORT, null],
    ["hi", LONG_HI, OTHER_HI],
  ] as const) {
    test(`prints as exactly one A5 page — ${lang}, ${name.length} characters${other ? " + long Other category" : ""}`, async ({ browserName }) => {
      test.skip(browserName !== "chromium", "PDF printing is Chromium-only in Playwright; the iPhone check is Aditya's");
      expect([...name].length).toBeLessThanOrEqual(60);
      sql(`update public.business set name = '${name.replace(/'/g, "''")}', category = '${other ? "other" : "dance"}',
           category_other = ${other ? `'${other}'` : "null"} where id = '${businessId}'`);
      const p = host.page;
      await p.goto(`/host/poster?lang=${lang}`);
      await p.evaluate(() => document.fonts.ready);
      await p.emulateMedia({ media: "print" });
      // A5 at 96 dpi: the name must sit fully inside the sheet, above the QR (wrapped, never cut).
      await p.setViewportSize({ width: 559, height: 794 });
      await p.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished)));
      const fit = await p.evaluate(() => {
        const sheet = document.querySelector<HTMLElement>("[data-testid=poster]")!;
        const inner = sheet.querySelector<HTMLElement>(".poster-in")!;
        const name = document.querySelector<HTMLElement>("[data-testid=poster-name]")!;
        const qr = document.querySelector<HTMLElement>("[data-testid=poster-qr]")!;
        const s = sheet.getBoundingClientRect();
        return {
          innerFits: inner.scrollHeight <= inner.clientHeight + 1 && inner.scrollWidth <= inner.clientWidth + 1,
          nameAboveQr: name.getBoundingClientRect().bottom <= qr.getBoundingClientRect().top,
          nameNotClipped: name.scrollWidth <= name.clientWidth + 1,
          sheetOnPage: s.bottom <= window.innerHeight + 1 && s.right <= window.innerWidth + 1,
          qrMm: (qr.getBoundingClientRect().width / 96) * 25.4,
          // The whole code is visible: square box, and the drawing inside reaches no further than the box.
          qrWhole:
            Math.abs(qr.getBoundingClientRect().height - qr.getBoundingClientRect().width) <= 1 &&
            qr.querySelector("svg")!.getBoundingClientRect().bottom <= qr.getBoundingClientRect().bottom + 1,
        };
      });
      expect(fit).toMatchObject({ innerFits: true, nameAboveQr: true, nameNotClipped: true, sheetOnPage: true, qrWhole: true });
      expect(fit.qrMm).toBeGreaterThanOrEqual(30);
      const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
      expect(pdfPages(pdf)).toBe(1);
      const [w, h] = pdfSize(pdf);
      expect(Math.round(w)).toBe(420); // A5 = 148 × 210 mm = 419.5 × 595.3 pt
      expect(Math.round(h)).toBe(595);
      await p.emulateMedia({ media: "screen" });
      await p.setViewportSize({ width: 390, height: 844 });
    });

    test(`Save poster → a real one-page A5 PDF whose QR scans — ${lang}, ${name.length} characters${other ? " + long Other category" : ""}`, async ({ baseURL }) => {
      test.setTimeout(60_000);
      sql(`update public.business set name = '${name.replace(/'/g, "''")}', category = '${other ? "other" : "dance"}',
           category_other = ${other ? `'${other}'` : "null"} where id = '${businessId}'`);
      const p = host.page;
      await p.goto(`/host/poster?lang=${lang}`);
      const save = p.getByTestId("poster-save");
      await expect(save).toBeEnabled({ timeout: 20_000 });
      await expect(save).toHaveAttribute("data-fits", "true"); // everything fits on the sheet
      // Test machines have no share sheet: take the download path the same way every time.
      await p.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
      const [download] = await Promise.all([p.waitForEvent("download"), save.click()]);
      expect(download.suggestedFilename()).toBe(`aangan-poster-${code}-${lang}.pdf`);
      const pdf = readFileSync((await download.path())!);
      expect(pdfPages(pdf)).toBe(1);
      const [w, h] = pdfSize(pdf);
      expect([Math.round(w), Math.round(h)]).toEqual([420, 595]); // exactly A5: nothing wasted on A5 paper
      const text = pdf.toString("latin1");
      expect(text).toContain("/Width 1748 /Height 2480"); // 300 dpi
      // The QR inside the PDF scans to exactly /p/<code>?s=qr.
      const len = Number(text.match(/\/DCTDecode \/Length (\d+) >>\nstream\n/)![1]);
      const start = text.indexOf(">>\nstream\n", text.indexOf("/DCTDecode")) + ">>\nstream\n".length;
      const jpeg = pdf.subarray(start, start + len).toString("base64");
      await p.addScriptTag({ path: require.resolve("jsqr/dist/jsQR.js") });
      // As a phone's camera does, coming nearer: five sizes, from half an A5 sheet's worth of dots to all of it. The
      // library misses about 1 clean code in 100 at one single size, so one miss of five is allowed, a wrong address never.
      const read = await p.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/jpeg;base64,${b64}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const jsQR = (window as unknown as { jsQR: (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR;
        return [600, 740, 874, 1100, 1300].map((w) => {
          const h = Math.round((w * 2480) / 1748);
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
          return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
        });
      }, jpeg);
      const right = `${baseURL!.replace(/\/+$/, "")}/p/${code}?s=qr`;
      expect(read.filter((x) => x !== null && x !== right)).toEqual([]);
      expect(read.filter((x) => x === right).length, JSON.stringify(read)).toBeGreaterThanOrEqual(4);
    });
  }

  test("Hindi app: poster screen reads in Hindi and fits", async ({ baseURL }) => {
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
    const p = host.page;
    await p.goto("/host/poster?lang=hi");
    await expect(p.getByTestId("poster-save")).toContainText("पोस्टर सेव या शेयर करें (PDF)", { timeout: 20_000 });
    await expect(p.getByTestId("poster")).toContainText("पेज देखने के लिए स्कैन करें");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
  });
});

test.describe("S4b · open counts", () => {
  const count = (source: string) =>
    Number(sql(`select coalesce(sum(n), 0) from public.page_open_count where business_id = '${businessId}' and source = '${source}'`));

  test("poster scan: counted once per phone per day, ?s= removed from the address bar", async ({ browser, baseURL }) => {
    sql(`update public.business set name = '${SHORT.replace(/'/g, "''")}' where id = '${businessId}'`);
    const visitor = await browser.newContext();
    await returning(visitor, baseURL!);
    const v = await visitor.newPage();
    await v.goto(`/p/${code}?s=qr`);
    await expect(v).toHaveURL(new RegExp(`/p/${code}/sample-priyas-art-club$`)); // redirected, then cleaned
    await expect.poll(() => count("qr")).toBe(1);
    await v.goto(`/p/${code}?s=qr`); // same phone, same day
    await expect(v).toHaveURL(/\/sample-priyas-art-club$/);
    await settled(v);
    expect(count("qr")).toBe(1);

    const second = await browser.newContext();
    await returning(second, baseURL!);
    const s = await second.newPage();
    await s.goto(`/p/${code}/sample-priyas-art-club?s=qr`);
    await expect(s).toHaveURL(/\/sample-priyas-art-club$/);
    await expect.poll(() => count("qr")).toBe(2);
    await s.goto(`/p/${code}?s=wa`);
    await expect(s).toHaveURL(/\/sample-priyas-art-club$/);
    await expect.poll(() => count("wa")).toBe(1);
    // A shared link from the page itself carries ?s=wa; the address shown stays clean.
    await expect(s.getByTestId("share-url")).not.toContainText("?s=");
    expect(decodeURIComponent((await s.getByTestId("share-whatsapp").getAttribute("href"))!)).toMatch(/\?s=wa$/);
    await visitor.close();
    await second.close();
  });

  test("the host's own scan doesn't count; Your page shows the numbers", async () => {
    const p = host.page;
    await p.goto(`/p/${code}?s=qr`);
    await expect(p).toHaveURL(/\/sample-priyas-art-club$/);
    await settled(p);
    expect(count("qr")).toBe(2);
    await p.goto("/host");
    await expect(p.getByTestId("page-live")).toContainText("Opened 3 times in the last 7 days");
    const opens = p.getByTestId("page-opens");
    await expect(opens).toContainText("Opens in the last 7 days: 3");
    await expect(opens).toContainText("2 from your poster QR");
    await expect(opens).toContainText("1 from links you or neighbours shared");
  });
});
