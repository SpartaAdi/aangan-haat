import { withWords } from "@/i18n/words";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sign, SignSquare } from "@/components/aangan/sign/Sign";
import { isDevGalleryEnabled } from "@/lib/env";
import type { BusinessType } from "@/lib/onboarding/catalog";

export const metadata: Metadata = { title: "Sign gallery", robots: { index: false, follow: false } };

// SAMPLE names on a preview-only page (CLAUDE.md rule 6); never served on Production.
const SAMPLES: { type: BusinessType; category: string | null; code: string; kind: string; name: string; by: string }[] = [
  { type: "class", category: "dance", code: "k7m2p", kind: "Dance", name: "Nritya Kathak Classes", by: "by Priya · Tower A3" },
  { type: "class", category: "dance", code: "q4x9d", kind: "Dance", name: "Taal Dance Studio", by: "by Meera · Tower B12" },
  { type: "class", category: "chess", code: "b3n8c", kind: "Chess", name: "Q", by: "by Jo · Clubhouse" },
  { type: "class", category: "tuition", code: "t5t5t", kind: "Tuition", name: "Venkatalakshmi's Bharatanatyam and Carnatic Music Academy 12", by: "by Venkatalakshmi · Tower B24" },
  { type: "food", category: "tiffin", code: "f1f2f", kind: "Tiffin", name: "Annapurna Tiffin", by: "by Sunita · Tower B2" },
  { type: "food", category: "cakes_bakes", code: "c8k3s", kind: "Cakes and bakes", name: "मीरा की रसोई", by: "मीरा का · टावर A1" },
  { type: "food", category: "pickles", code: "p1c7l", kind: "Pickles", name: "Supercalifragilisticexpialidocious Achaar", by: "by Dadi · Tower A6" },
  { type: "service", category: "tailoring", code: "s9w1n", kind: "Tailoring", name: "Stitch & Style", by: "by Farah · Tower B7" },
  { type: "service", category: "mehendi", code: "m3h4d", kind: "Mehendi", name: "विद्यार्थियों के लिए स्वादिष्ट प्रशिक्षण केंद्र", by: "by Kavya · Tower B9" },
  { type: "made", category: "candles", code: "d1y4s", kind: "Candles", name: "Roshni Candles", by: "by Anu · Tower A2" },
  { type: "made", category: "plants", code: "g2r5n", kind: "Plants", name: "Green Corner", by: "by Vikram · Tower B18" },
  { type: "event", category: "birthday", code: "e6v2t", kind: "Birthday", name: "Diwali Mela", by: "by Ritu · Clubhouse" },
];

/** Every look of the sign on one preview-only screen (names of 1 and 60 letters, Hindi, all five kinds). Never on Production. */
function DevSignPage() {
  if (!isDevGalleryEnabled()) notFound();
  return (
    <main className="mx-auto max-w-lg space-y-6 p-4" data-testid="sign-gallery">
      {SAMPLES.map((s) => (
        <div key={s.code} className="space-y-2" data-testid="sign-sample">
          <Sign {...s} />
          <div className="flex items-center gap-3 pt-2">
            <SignSquare {...s} />
            <div className="w-56">
              <Sign {...s} size="small" testId="sign-small" />
            </div>
          </div>
        </div>
      ))}
    </main>
  );
}

export default withWords("app/dev/sign/page", DevSignPage);
