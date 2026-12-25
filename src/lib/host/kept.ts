import type { Kept } from "@/components/aangan/KeepForm";

/**
 * R2b · what the host typed on Add order or Add job, handed back with the problem so nothing is typed twice. It travels in
 * the answer's body only: a name, a tower and a flat never go into an address. Fixed boxes, each cut to a sane length.
 */
export function kept(form: FormData, problem: string): Kept {
  const typed: [string, string][] = [];
  for (const [name, v] of form.entries())
    if (typeof v === "string" && /^(name|tower|flat|pickup_on|pickup_note|on|note|qty_[0-9a-f-]{36})$/i.test(name)) typed.push([name, v.slice(0, 80)]);
  return { problem, typed: typed.slice(0, 120) };
}
