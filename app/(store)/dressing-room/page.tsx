import type { Metadata } from "next";
import { Suspense } from "react";
import { DressingRoom } from "@/components/avatar/dressing-room";

export const metadata: Metadata = { title: "Dressing room · Urban Theory" };

export default function DressingRoomPage() {
  return (
    <main className="min-h-[80vh]">
      <Suspense>
        <DressingRoom />
      </Suspense>
    </main>
  );
}
