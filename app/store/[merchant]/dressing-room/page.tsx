import type { Metadata } from "next";
import { Suspense } from "react";
import { DressingRoom } from "@/components/avatar/dressing-room";

// Every known address here is built ahead of time, so there is no loading state to design for.
export const instant = false;

export const metadata: Metadata = { title: "Dressing room" };

export default function Page() {
  return (
    <main className="min-h-[80vh]">
      <Suspense>
        <DressingRoom />
      </Suspense>
    </main>
  );
}
