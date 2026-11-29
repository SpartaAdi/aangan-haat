"use client";

import { Fingerprint, Laptop, Smartphone, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { passkeyRegisterFinish, passkeyRegisterStart, passkeyRemove } from "@/app/signin/passkey-actions";
import { Button } from "@/components/ui/button";
import { platformPasskeyAvailable, reportPasskeyEvent } from "@/lib/passkey/device";
import { notify } from "@/lib/toast";

const BottomSheet = dynamic(() => import("@/components/aangan/BottomSheet").then((m) => m.BottomSheet), { ssr: false });

const ICON = { iphone: Smartphone, ipad: Smartphone, android: Smartphone, computer: Laptop, other: Fingerprint } as const;

export type PasskeyRow = { id: string; kind: "iphone" | "ipad" | "android" | "computer" | "other"; device: string; added: string };

/** List + remove (with a confirm sheet) + "Add this device". The list itself comes from the server. */
export function PasskeyManager({ rows }: { rows: PasskeyRow[] | null }) {
  const t = useTranslations("passkey");
  const [canAdd, setCanAdd] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<PasskeyRow | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    let live = true;
    void platformPasskeyAvailable().then((yes) => live && setCanAdd(yes));
    return () => {
      live = false;
    };
  }, []);

  const add = async () => {
    setAdding(true);
    let message = t("addFailed");
    try {
      const [ceremony, start] = await Promise.all([import("@/lib/passkey/webauthn"), passkeyRegisterStart()]);
      if (!start.ok) {
        if (start.reason === "limit") message = t("limit");
      } else {
        const made = await ceremony.createPasskey(start.options);
        if (!made.ok) {
          reportPasskeyEvent("pk_register_failed");
          message = made.reason === "cancelled" ? t("cancelled") : made.reason === "already" ? t("already") : t("addFailed");
        } else {
          const done = await passkeyRegisterFinish({ challengeId: start.challengeId, credential: made.credential });
          message = done.ok ? t("done") : done.reason === "limit" ? t("limit") : done.reason === "already" ? t("already") : t("addFailed");
        }
      }
    } catch {
      // "Couldn't turn it on"
    }
    setAdding(false);
    void notify(message);
  };

  const remove = async () => {
    if (!confirm) return;
    setRemoving(true);
    const res = await passkeyRemove({ id: confirm.id }).catch(() => ({ ok: false as const }));
    setRemoving(false);
    setConfirm(null);
    void notify(res.ok ? t("removedToast") : t("removeFailed"));
  };


  return (
    <>
      {rows === null ? (
        <p className="py-3 text-body text-ink-2">{t("listFailed")}</p>
      ) : rows.length === 0 ? (
        <p className="py-3 text-body text-ink-2">{t("none")}</p>
      ) : (
        <ul className="mt-2">
          {rows.map((r) => {
            const I = ICON[r.kind];
            return (
              <li key={r.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
                <I className="size-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-body font-semibold text-ink">{r.device}</p>
                  <p className="text-small text-ink-2">{t("addedOn", { date: r.added })}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirm(r)}
                  aria-label={t("removeLabel", { device: r.device, date: r.added })}
                  className="pressable grid min-h-11 min-w-11 shrink-0 place-items-center rounded-pill text-danger"
                >
                  <Trash2 className="size-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {canAdd && (
        <div className="border-t border-line py-3">
          <Button variant="secondary" onClick={add} disabled={adding} aria-busy={adding}>
            <Fingerprint aria-hidden />
            {adding ? t("adding") : t("add")}
          </Button>
        </div>
      )}
      {confirm && (
        <BottomSheet
          open
          onOpenChange={(o) => {
            if (!o && !removing) setConfirm(null);
          }}
          title={t("removeTitle", { device: confirm.device })}
          description={t("removeBody")}
          footer={
            <div className="space-y-2 pb-3">
              <Button variant="danger" onClick={remove} disabled={removing} aria-busy={removing}>
                <Trash2 aria-hidden />
                {t("remove")}
              </Button>
              <Button variant="ghost" onClick={() => setConfirm(null)} disabled={removing}>
                {t("keep")}
              </Button>
            </div>
          }
        >
          <p className="text-small text-ink-2">{t("addedOn", { date: confirm.added })}</p>
        </BottomSheet>
      )}
    </>
  );
}
