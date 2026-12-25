import type { Metadata } from "next";
import { SavedPage } from "@/components/for-you/saved-page";

export const metadata: Metadata = { title: "Saved · Urban Theory" };

export default function Saved() {
  return (
    <main className="min-h-[60vh]">
      <SavedPage />
    </main>
  );
}
