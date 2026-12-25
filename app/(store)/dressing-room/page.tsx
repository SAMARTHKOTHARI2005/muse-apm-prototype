import type { Metadata } from "next";
import { Suspense } from "react";
import { DressingRoom } from "@/components/avatar/dressing-room";
import { defaultMerchant as merchant } from "@/lib/merchants";

export const metadata: Metadata = { title: `Dressing room · ${merchant.name}` };

export default function Page() {
  return (
    <main className="min-h-[80vh]">
      <Suspense>
        <DressingRoom />
      </Suspense>
    </main>
  );
}
