import { withWords } from "@/i18n/words";
import { LegalDocPage } from "@/components/aangan/legal/LegalDocPage";

export const metadata = { title: "Host Agreement" };

/** S12b · Host Agreement (launch-1), text in content/legal/<version>/host.en.md. Opens logged out. */
async function HostAgreementPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <LegalDocPage page="host" from={from} />;
}

export default withWords("app/host-agreement/page", HostAgreementPage);
