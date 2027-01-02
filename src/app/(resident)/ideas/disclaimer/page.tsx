import { withWords } from "@/i18n/words";
import { LegalDocPage } from "@/components/aangan/legal/LegalDocPage";

export const metadata = { title: "About ideas and kits" };

/** S12b · the ideas disclaimer (launch-1), text in content/legal/<version>/disclaimer.en.md. Static beats [slug]. */
async function IdeasDisclaimerPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <LegalDocPage page="disclaimer" from={from} />;
}

export default withWords("app/(resident)/ideas/disclaimer/page", IdeasDisclaimerPage);
