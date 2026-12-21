import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { LEGAL_SITE, LEGAL_VERSION, OPERATOR, type LegalPage } from "./config";
import { fillTokens, parseMarkdown, stripComments, type Block } from "./markdown";

/** "+91 98765 43210" from the help number, or null when it isn't set. */
export function helpWhatsappNumber(): string | null {
  const n = normalizeIndianMobile(process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? "");
  return n ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : null;
}

/** Values for the {{TOKENS}} in the legal Markdown. */
export function legalTokens(): Record<string, string> {
  return {
    OPERATOR: OPERATOR.name,
    EMAIL: OPERATOR.email,
    ADDRESS: OPERATOR.address,
    HOURS: OPERATOR.hours,
    VERSION: LEGAL_VERSION,
    SITE: LEGAL_SITE,
    WHATSAPP: helpWhatsappNumber() ?? "the WhatsApp button on this page",
  };
}

const cache = new Map<string, Block[]>();

/**
 * The page's full English text, read once per server instance. The files are traced into the deployment
 * (next.config.ts outputFileTracingIncludes).
 */
export function loadLegal(page: LegalPage, version: string = LEGAL_VERSION): Block[] {
  const key = `${version}/${page}`;
  let blocks = cache.get(key);
  if (!blocks) {
    const file = path.join(process.cwd(), "content", "legal", version, `${page}.en.md`);
    blocks = parseMarkdown(fillTokens(stripComments(readFileSync(file, "utf8")), legalTokens()));
    cache.set(key, blocks);
  }
  return blocks;
}
