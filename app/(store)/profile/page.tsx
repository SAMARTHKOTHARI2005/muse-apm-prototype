import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile/profile-page";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `Your style · ${merchant.name}` };

export default function Page() {
  return (
    <main className="min-h-[60vh]">
      <ProfilePage />
    </main>
  );
}
