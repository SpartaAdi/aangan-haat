import { LegalDocPage } from "@/components/aangan/legal/LegalDocPage";

export const metadata = { title: "Privacy Notice" };

/** S7c · Privacy Notice, version in src/lib/legal/config.ts, text in content/legal/<version>/privacy.en.md. */
export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <LegalDocPage page="privacy" from={from} />;
}
