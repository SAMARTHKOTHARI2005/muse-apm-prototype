import type { Metadata } from "next";
import { ForYouFeed } from "@/components/for-you/for-you-feed";

export const metadata: Metadata = { title: "For you · Urban Theory" };

export default function ForYouPage() {
  return (
    <main className="min-h-[70vh] bg-linen">
      <ForYouFeed />
    </main>
  );
}
