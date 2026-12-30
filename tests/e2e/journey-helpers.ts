import ExcelJS from "exceljs";
import type { Browser, Locator, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { expect } from "./fixtures";
import { emailCode, settled, untilLive } from "./helpers";
import { digits, sql, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * R5a · the whole journeys (journey-*.spec.ts): one continuous story per test, through the real screens, and after every
 * step the database is read. Only what happens outside the app is made by hand: time that passes, and WhatsApp itself.
 */

/** Aditya at his desk: signed in, with the authenticator, on the console's Home. */
export async function openConsole(browser: Browser, baseURL: string): Promise<Person> {
  const a = await fastSignIn(browser, baseURL, "Aditya", "Singh");
  sql(`update public.profile set roles = '{resident,admin}' where id = '${uuid(a.id)}'`);
  const address = `desk-${digits(a.mobile)}@example.com`;
  const p = a.page;
  await p.goto("/admin");
  await p.getByLabel("Email").fill(address);
  await p.getByRole("button", { name: "Send a code to this email" }).click();
  await p.getByLabel("Code from the email").fill(await emailCode(address));
  await p.getByRole("button", { name: "Add this email" }).click();
  await p.getByRole("button", { name: "Show the QR code" }).click();
  await p.getByLabel("6-digit code").fill(totp((await p.locator("code").innerText()).trim()));
  await p.getByRole("button", { name: "Confirm and open the console" }).click();
  await expect(p.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  return a;
}

/** A host who said yes to the Host Agreement when their page was made, and stands in the host view. */
export async function hostOf(browser: Browser, baseURL: string, first: string, last: string): Promise<Person> {
  const h = await fastSignIn(browser, baseURL, first, last, true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${uuid(h.id)}';
       insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${uuid(h.id)}', private.host_agreement_version(), 'en') on conflict do nothing`);
  return h;
}

/** Everything one page waits for, by Aditya's own taps: the words, the photos, the flat (its paper opened first). */
export async function passPage(a: Page, o: { page: string; person: string; photos?: number }) {
  await a.goto("/admin/pages");
  await settled(a);
  const card = a.getByTestId("page-check").filter({ hasText: o.page });
  await card.getByTestId("page-ok").click();
  await expect(card.getByTestId("page-ok")).toHaveCount(0);
  await a.goto("/admin/photos");
  await settled(a);
  const photos = a.getByTestId("photo-waiting").filter({ hasText: o.page });
  for (let left = o.photos ?? 2; left > 0; left--) {
    await expect(photos).toHaveCount(left);
    await photos.first().getByRole("button", { name: "Approve" }).click();
  }
  await expect(photos).toHaveCount(0);
  await a.goto("/admin/flats");
  await settled(a);
  const flat = a.getByTestId("flat-check").filter({ hasText: o.person });
  await flat.getByRole("button", { name: "Open file" }).click();
  const [paper] = await Promise.all([a.waitForEvent("popup"), flat.getByRole("button", { name: "To check the flat" }).click()]);
  await paper.waitForURL(/\/storage\/v1\/object\/sign\/verification\//);
  await paper.close();
  await flat.getByRole("button", { name: "Approve" }).click();
  await expect(flat.getByText("file deleted ✓")).toBeVisible();
}

/** An Excel file, as rows. */
export async function excel(p: Page, button: Locator): Promise<(string | number)[][]> {
  await untilLive(button);
  const [d] = await Promise.all([p.waitForEvent("download"), button.click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile((await d.path())!);
  const out: (string | number)[][] = [];
  for (const sheet of wb.worksheets) sheet.eachRow((r) => void out.push((r.values as (string | number)[]).slice(1)));
  return out;
}

export const toast = (p: Page, text: string | RegExp) => p.locator("[data-sonner-toast]").filter({ hasText: text }).first();
export const undo = (p: Page, text: string | RegExp) => toast(p, text).getByRole("button", { name: "Undo" });
