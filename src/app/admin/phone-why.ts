import { adminST } from "@/lib/admin/t";

const REASONS = {
  flat_check: ["document_unclear", "details_differ", "they_asked"],
  fssai: ["number_not_found", "details_differ", "they_asked"],
} as const;

/** The words of "Why do you need the number?" for one admin list (S-AUDIT 2a). The keys are the database's own list. */
export function phoneWhy(kind: keyof typeof REASONS) {
  return {
    reasons: REASONS[kind].map((key) => ({ key, label: adminST(`why.${kind}.${key}` as Parameters<typeof adminST>[0]) })),
    strings: { ask: adminST("why.phoneAsk"), logged: adminST("why.logged"), cancel: adminST("why.cancel"), show: adminST("why.show"), failed: adminST("why.failed") },
  };
}
