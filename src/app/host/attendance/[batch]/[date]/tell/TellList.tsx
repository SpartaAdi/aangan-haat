"use client";

import { CheckCircle2, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { CopyIcon } from "@/components/aangan/CopyIcon";
import { EmptyState } from "@/components/aangan/EmptyState";
import { copyText } from "@/lib/clipboard";
import { notify } from "@/lib/toast";

type Row = { e: string; title: string; sub: string; href: string; /** The same message, to copy. */ text: string };

const EVENT = "aangan-told";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
};

const read = (key: string): string[] => {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/**
 * One WhatsApp button per absent child's parent. Each is a plain link to WhatsApp: no refresh or navigation inside
 * the app before it (S5 lesson — that breaks the hand-off on iPhone). "Opened ✓" is remembered on this phone only.
 */
export function TellList({ storeKey, rows, backHref }: { storeKey: string; rows: Row[]; backHref: string }) {
  const t = useTranslations("attendance");
  const tm = useTranslations("message");
  // Read from this phone's storage after hydration (the server has no idea what was opened here).
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(storeKey) ?? "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]",
  );
  const opened = raw === "[]" ? [] : read(storeKey);

  const mark = (e: string) => {
    const next = [...new Set([...read(storeKey), e])];
    try {
      window.localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* private mode: the tick just won't stick */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  if (!rows.length) return <EmptyState icon={<CheckCircle2 />} title={t("tellEmpty")} body={t("tellEmptyBody")} cta={{ label: t("tellEmptyBack"), href: backHref }} />;

  return (
    <ul className="space-y-2" data-testid="tell-list">
      {rows.map((r) => {
        const done = opened.includes(r.e);
        return (
          <li key={r.e} className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="tell-row">
            <span className="min-w-0 flex-[1_1_7.5rem]">
              <span className="block break-words text-body-strong text-ink">{r.title}</span>
              {r.sub && <span className="block break-words text-small text-ink-2">{r.sub}</span>}
              {done && (
                <span className="mt-1 inline-block rounded-chip bg-success-tint px-2 py-0.5 text-small font-semibold text-success-ink" data-testid="tell-opened">
                  {t("opened")}
                </span>
              )}
            </span>
            <span className="flex gap-2">
            <a
              href={r.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => mark(r.e)}
              aria-label={t("tellAria", { name: r.title })}
              data-testid="tell-wa"
              className="pressable inline-flex min-h-13 shrink-0 items-center gap-2 rounded-card bg-whatsapp px-4 text-body font-semibold text-white"
            >
              <MessageCircle className="size-5" aria-hidden />
              {t("tellButton")}
            </a>
            <CopyIcon label={t("tellCopy", { name: r.title })} onClick={() => void copyText(r.text).then((ok) => notify(tm(ok ? "copied" : "copyFailed")))} testId="tell-copy" />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
