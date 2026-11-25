/**
 * Link builders — ARCHITECTURE.md §6. Pure, unit-tested.
 * The platform never touches money: UPI links point straight at the host's own UPI ID.
 */

/** Normalises an Indian mobile to 12 digits (91XXXXXXXXXX). Returns null if it isn't one. */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) return digits;
  return null;
}

/**
 * WhatsApp click-to-chat link with the message pre-filled.
 * No phone → WhatsApp asks the user to pick a chat (used by "Share to WhatsApp").
 */
export function waLink(phone: string | null | undefined, text: string): string {
  const query = `text=${encodeURIComponent(text)}`;
  if (!phone) return `https://wa.me/?${query}`;
  const n = normalizeIndianMobile(phone);
  if (!n) throw new Error("waLink: not an Indian mobile number");
  return `https://wa.me/${n}?${query}`;
}

const VPA = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

export function isValidVpa(vpa: string): boolean {
  return VPA.test(vpa.trim());
}

export interface UpiParams {
  /** Host's own UPI ID, e.g. priya@okicici */
  vpa: string;
  /** Payee name shown in the UPI app */
  name: string;
  /** Rupees. Omit to let the payer type it. */
  amount?: number;
  /** Shown in the payer's UPI history, e.g. "Kathak fee Dec" */
  note?: string;
}

/** upi://pay?pa=…&pn=…&am=…&cu=INR&tn=… (NPCI deep-link spec). */
export function upiLink({ vpa, name, amount, note }: UpiParams): string {
  const pa = vpa.trim();
  if (!isValidVpa(pa)) throw new Error("upiLink: invalid UPI ID");
  const parts = [`pa=${encodeURIComponent(pa)}`, `pn=${encodeURIComponent(name.trim())}`];
  if (amount !== undefined) {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("upiLink: amount must be positive");
    parts.push(`am=${amount.toFixed(2)}`);
  }
  parts.push("cu=INR");
  if (note) parts.push(`tn=${encodeURIComponent(note.trim().slice(0, 50))}`);
  return `upi://pay?${parts.join("&")}`;
}
