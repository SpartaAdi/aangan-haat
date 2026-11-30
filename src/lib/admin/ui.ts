import "server-only";
import { adminT as t } from "./t";
import type { MessageStrings } from "@/app/admin/MessageButton";

/** Shared admin table styles (desktop-first console). */
export const th = "px-3 py-2 text-left text-micro font-semibold uppercase tracking-micro text-ink-3";
export const td = "px-3 py-3 align-top text-body text-ink";
export const card = "rounded-card bg-surface shadow-card";

export const adminDay = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));

/** "5 h", "2 d 3 h", "40 min" — for timers. */
export function span(ms: number): string {
  const m = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d} d ${rh} h` : `${d} d`;
}

export function messageStrings(ready?: string): MessageStrings {
  return {
    working: t("common.working"),
    copy: t("common.copy"),
    copied: t("common.copied"),
    openWhatsapp: t("common.openWhatsapp"),
    popupBlocked: t("common.popupBlocked"),
    openHere: t("common.openHere"),
    logged: t("common.phoneLogged"),
    ready,
  };
}

/** Request time for timers (server components render once per request). */
export function requestNow(): number {
  return Date.now();
}
