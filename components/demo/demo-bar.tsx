"use client";
// The strip over every store and Studio page. It says the demo has two sides and moves between them.
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { MuseMark } from "@/components/muse/muse-mark";
import { useLocal, writeLocal } from "@/lib/client/local-store";
import { SEEN_STUDIO } from "./seen";

export function DemoBar({ side, storeHref, studioHref, children }: { side: "store" | "studio"; storeHref: string; studioHref: string; children?: ReactNode }) {
  const [seenStudio] = useLocal<boolean>(SEEN_STUDIO, false);
  useEffect(() => {
    if (side === "studio") writeLocal(SEEN_STUDIO, true);
  }, [side]);

  const tab = "flex min-h-10 flex-1 items-center justify-center rounded-full px-3 text-[14px] font-medium whitespace-nowrap transition sm:flex-none sm:px-5";
  const on = `${tab} bg-white text-[#0a1433]`;
  const off = `${tab} text-white hover:bg-white/15`;
  // Until Studio has been opened once, its button is the brightest thing on the page.
  const invite = `${tab} bg-[#2f6bff] text-white hover:bg-[#1d54dd]`;
  return (
    <div className="on-dark sticky top-0 z-[45] h-(--demo-bar) bg-[#0a1433] font-sans text-white">
      <div className="mx-auto grid h-full max-w-[1440px] items-center gap-4 px-3 sm:px-8 lg:grid-cols-[1fr_auto_1fr]">
        <p className="hidden items-center gap-2.5 text-[13px] text-white/80 lg:flex">
          <MuseMark size={22} /> Muse demo: one product, two sides
        </p>
        <nav aria-label="Sides of the demo" className="flex w-full gap-1 rounded-full bg-white/10 p-1 sm:mx-auto sm:w-auto">
          <Link href={storeHref} aria-current={side === "store" ? "true" : undefined} className={side === "store" ? on : off}>
            Shopper store
          </Link>
          <Link href={studioHref} aria-current={side === "studio" ? "true" : undefined} className={side === "studio" ? on : seenStudio ? off : invite}>
            Merchant Studio{side === "store" && !seenStudio && <span aria-hidden className="ml-1.5">→</span>}
          </Link>
        </nav>
        <div className="hidden items-center justify-end gap-5 text-[13px] text-white/80 lg:flex">{children}</div>
      </div>
    </div>
  );
}
