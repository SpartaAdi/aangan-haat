"use client";

import { Fingerprint, Laptop, Smartphone, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import { passkeyRegisterFinish, passkeyRegisterStart, passkeyRemove, passkeyStepUp } from "@/app/signin/passkey-actions";
import { Button } from "@/components/ui/button";
import { passkeysHere, platformPasskeyAvailable, rememberPasskeysHere, reportPasskeyEvent } from "@/lib/passkey/device";
import { notify } from "@/lib/toast";

const BottomSheet = dynamic(() => import("@/components/aangan/BottomSheet").then((m) => m.BottomSheet), { ssr: false });

const ICON = { iphone: Smartphone, ipad: Smartphone, android: Smartphone, computer: Laptop, other: Fingerprint } as const;

export type PasskeyRow = { id: string; kind: "iphone" | "ipad" | "android" | "computer" | "other"; device: string; added: string };

/** List + remove (with a confirm sheet) + "Add this device". The list itself comes from the server. */
export function PasskeyManager({ rows }: { rows: PasskeyRow[] | null }) {
  const t = useTranslations("passkey");
  const [canAdd, setCanAdd] = useState(false);
  // S9c V-7: ids of passkeys added on THIS phone (remembered on the phone). One still listed = this phone is set up.
  const [here, setHere] = useState<string[]>([]);
  const onThisPhone = !!rows?.some((r) => here.includes(r.id));
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<PasskeyRow | null>(null);
  const [removing, setRemoving] = useState(false);
  // Accounts with an authenticator app (admins): Supabase first wants its code (aal2).
  const [stepUp, setStepUp] = useState<{ retry: "add" } | { retry: "remove"; row: PasskeyRow } | null>(null);

  useEffect(() => {
    let live = true;
    void platformPasskeyAvailable().then((yes) => {
      if (!live) return;
      setHere(passkeysHere());
      setCanAdd(yes);
    });
    return () => {
      live = false;
    };
  }, []);

  const alreadyHere = () => {
    rememberPasskeysHere((rows ?? []).map((r) => r.id));
    setHere(passkeysHere());
  };

  const add = async () => {
    setAdding(true);
    let message = t("addFailed");
    try {
      const [ceremony, start] = await Promise.all([import("@/lib/passkey/webauthn"), passkeyRegisterStart()]);
      if (!start.ok) {
        if (start.reason === "needs_code") {
          setAdding(false);
          setStepUp({ retry: "add" });
          return;
        }
        if (start.reason === "limit") message = t("limit");
      } else {
        const made = await ceremony.createPasskey(start.options);
        if (!made.ok) {
          reportPasskeyEvent("pk_register_failed");
          message = made.reason === "cancelled" ? t("cancelled") : made.reason === "already" ? t("already") : t("addFailed");
          // The phone says it already holds one for this account: it is one of the listed ones.
          if (made.reason === "already") alreadyHere();
        } else {
          const done = await passkeyRegisterFinish({ challengeId: start.challengeId, credential: made.credential });
          message = done.ok ? t("done") : done.reason === "limit" ? t("limit") : done.reason === "already" ? t("already") : t("addFailed");
          if (done.ok) {
            rememberPasskeysHere([done.id]);
            setHere(passkeysHere());
          } else if (done.reason === "already") alreadyHere();
        }
      }
    } catch {
      // "Couldn't turn it on"
    }
    setAdding(false);
    void notify(message);
  };

  const removeRow = async (row: PasskeyRow) => {
    setRemoving(true);
    const res = await passkeyRemove({ id: row.id }).catch(() => ({ ok: false as const, reason: "failed" as const }));
    setRemoving(false);
    setConfirm(null);
    if (!res.ok && "reason" in res && res.reason === "needs_code") return setStepUp({ retry: "remove", row });
    void notify(res.ok ? t("removedToast") : t("removeFailed"));
  };
  const remove = async () => {
    if (confirm) await removeRow(confirm);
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
      {stepUp && (
        <CodeStep
          onCancel={() => setStepUp(null)}
          onDone={() => {
            const next = stepUp;
            setStepUp(null);
            if (next.retry === "add") void add();
            else void removeRow(next.row);
          }}
        />
      )}
      {canAdd && onThisPhone && !stepUp && (
        <p className="border-t border-line py-3 text-body font-semibold text-success-ink" data-testid="passkey-here">
          {t("hereSet")}
        </p>
      )}
      {canAdd && !onThisPhone && !stepUp && (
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

/** "Enter your authenticator code first" — inline, then the add/remove carries on. */
function CodeStep({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const t = useTranslations("passkey");
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<"wrong" | "busy" | "failed" | null>(null);
  return (
    <form
      className="space-y-3 border-t border-line py-3"
      aria-labelledby={`${id}-t`}
      onSubmit={async (e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\D/g, "");
        setBusy(true);
        setProblem(null);
        const res = await passkeyStepUp(code).catch(() => ({ ok: false as const, problem: "failed" as const }));
        setBusy(false);
        if (res.ok) onDone();
        else setProblem(res.problem);
      }}
    >
      <p id={`${id}-t`} className="text-body font-semibold text-ink">
        {t("needsCodeTitle")}
      </p>
      <p className="text-small text-ink-2">{t("needsCodeBody")}</p>
      <label htmlFor={`${id}-c`} className="block text-small font-semibold text-ink">
        {t("codeLabel")}
      </label>
      <input
        id={`${id}-c`}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        disabled={busy}
        className="min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 font-display text-h2 tracking-[0.3em] text-ink outline-none focus:border-brand"
      />
      {problem && (
        <p role="alert" className="text-small text-danger">
          {problem === "busy" ? t("codeBusy") : problem === "wrong" ? t("codeWrong") : t("removeFailed")}
        </p>
      )}
      <Button type="submit" disabled={busy} aria-busy={busy}>
        {busy ? t("codeChecking") : t("codeContinue")}
      </Button>
      <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
        {t("codeCancel")}
      </Button>
    </form>
  );
}
