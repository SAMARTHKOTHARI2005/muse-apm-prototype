import type { Metadata } from "next";
import { SavedPage } from "@/components/for-you/saved-page";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `Saved · ${merchant.name}` };

export default function Page() {
  return (
    <main className="min-h-[60vh]">
      <SavedPage />
    </main>
  );
}
