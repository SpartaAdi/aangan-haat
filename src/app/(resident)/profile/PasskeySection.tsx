import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { auth } from "@/lib/auth/account";
import { isPasskeyDevice, passkeysAllowedFor } from "@/lib/auth/passkey";
import { PasskeyManagerLazy as PasskeyManager } from "@/components/aangan/PasskeyLazy";
import type { PasskeyRow } from "./PasskeyManager";

const card = "rounded-card bg-surface px-4 py-1 shadow-card";

/** S9b: once per request, so Profile can start it in the same wave as its other reads. */
export const loadPasskeys = cache((userId: string) => (passkeysAllowedFor(userId) ? auth().listPasskeys().catch(() => null) : Promise.resolve(null)));

/**
 * Profile → "Face ID & fingerprint" (S2b). Only for people the PASSKEYS flag allows.
 * Each passkey: device type set when it was added ("iPhone", "Android phone", "Computer") + date added.
 */
export async function PasskeySection({ userId }: { userId: string }) {
  if (!passkeysAllowedFor(userId)) return null;
  const t = await getTranslations("passkey");
  const locale = await getLocale();
  const list = await loadPasskeys(userId);
  const date = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  // null = couldn't load: say so, never "Not turned on yet." (that would be a guess).
  const rows: PasskeyRow[] | null =
    list && list.ok
      ? list.items.map((p) => {
          const kind = isPasskeyDevice(p.name) ? p.name : "other";
          return { id: p.id, kind, device: t(`device.${kind}`), added: date.format(new Date(p.createdAt)) };
        })
      : null;
  return (
    <section className={card} aria-labelledby="pk-title">
      <h2 id="pk-title" className="pt-3 text-micro font-semibold uppercase tracking-micro text-ink-3">
        {t("section")}
      </h2>
      <p className="mt-1 text-small text-ink-2">{t("sectionBody")}</p>
      <PasskeyManager rows={rows} />
    </section>
  );
}
