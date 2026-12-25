import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile/profile-page";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const metadata: Metadata = { title: "Your style" };

export default function Page() {
  return (
    <main className="min-h-[60vh]">
      <ProfilePage />
    </main>
  );
}
