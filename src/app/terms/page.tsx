import { withWords } from "@/i18n/words";
import { LegalDocPage } from "@/components/aangan/legal/LegalDocPage";

export const metadata = { title: "Terms of Use" };

/** S7c · Terms of Use, version in src/lib/legal/config.ts, text in content/legal/<version>/terms.en.md. */
async function TermsPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <LegalDocPage page="terms" from={from} />;
}

export default withWords("app/terms/page", TermsPage);
