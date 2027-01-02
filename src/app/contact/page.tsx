import { withWords } from "@/i18n/words";
import { LegalDocPage } from "@/components/aangan/legal/LegalDocPage";

export const metadata = { title: "Complaints & contact" };

/** S7c · Complaints & contact, version in src/lib/legal/config.ts, text in content/legal/<version>/contact.en.md. */
async function ContactPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <LegalDocPage page="contact" from={from} />;
}

export default withWords("app/contact/page", ContactPage);
