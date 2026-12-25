import type { Metadata } from "next";
import { SavedPage } from "@/components/for-you/saved-page";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const metadata: Metadata = { title: "Saved" };

export default function Page() {
  return (
    <main className="min-h-[60vh]">
      <SavedPage />
    </main>
  );
}
