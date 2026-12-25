import type { Metadata } from "next";
import { ForYouFeed } from "@/components/for-you/for-you-feed";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const metadata: Metadata = { title: "For you" };

export default function Page() {
  return (
    <main className="min-h-[70vh] bg-linen">
      <ForYouFeed />
    </main>
  );
}
