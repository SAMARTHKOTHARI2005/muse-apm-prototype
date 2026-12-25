import type { Metadata } from "next";
import { ForYouFeed } from "@/components/for-you/for-you-feed";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `For you · ${merchant.name}` };

export default function Page() {
  return (
    <main className="min-h-[70vh] bg-linen">
      <ForYouFeed />
    </main>
  );
}
