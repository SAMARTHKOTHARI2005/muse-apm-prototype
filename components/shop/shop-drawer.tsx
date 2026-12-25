"use client";
// One side drawer for Muse, the bag and checkout. Muse stays mounted so the conversation survives a trip to the bag.
import { useRef, useState } from "react";
import { useDialog } from "@/lib/client/use-dialog";
import Link from "next/link";
import { Figure } from "@/components/avatar/figure";
import { roomHref } from "@/components/avatar/figure-sheet";
import { MuseChat } from "@/components/muse/muse-chat";
import { BLANK_PROFILE } from "@/lib/profile";
import { BagView } from "./bag-view";
import { CheckoutView } from "./checkout-view";
import { useShop } from "./shop-provider";
import { useStore } from "./store-context";
import { CloseIcon } from "@/components/ui/icons";

export function ShopDrawer() {
  const { merchant } = useStore();
  const shop = useShop();
  const { close } = shop;
  const tryOn = shop.tryOn;
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const open = shop.view !== "closed";

  if (open && !mounted) setMounted(true); // mount on first open, then keep Muse alive

  // While try-on is open on top, Escape belongs to it.
  useDialog(open, () => !tryOn && close(), panel);

  if (!mounted) return null;

  const tab = (id: "muse" | "bag", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={shop.view === id || (id === "bag" && shop.view === "checkout")}
      onClick={() => (id === "muse" ? shop.openMuse() : shop.openBag())}
      className={`relative pb-3 text-[13px] tracking-[0.08em] uppercase transition ${
        shop.view === id || (id === "bag" && shop.view === "checkout") ? "text-ink" : "text-stone hover:text-ink"
      }`}
    >
      {label}
      {(shop.view === id || (id === "bag" && shop.view === "checkout")) && <span className="absolute inset-x-0 -bottom-px h-px bg-ink" />}
    </button>
  );

  return (
    <div className={`fixed inset-0 z-[100] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={shop.close} className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      {shop.view === "muse" && shop.wearing.length > 0 && !shop.paused && (
        <aside aria-label="The look on your figure" className="animate-fade absolute inset-y-0 right-[600px] hidden w-[min(420px,calc(100vw-640px))] flex-col bg-studio min-[1100px]:flex">
          <Figure ids={shop.wearing} profile={shop.profile ?? BLANK_PROFILE} className="min-h-0 flex-1" />
          <div className="border-t border-line px-5 py-4">
            <Link href={roomHref(shop.wearing)} onClick={shop.close} className="text-[13px] underline underline-offset-4 hover:text-clay">
              Open in the dressing room
            </Link>
            <p className="mt-1 text-[12px] leading-relaxed text-stone">Style preview on a drawn figure, not a fit prediction.</p>
          </div>
        </aside>
      )}
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Muse and your bag"
        className={`absolute inset-y-0 right-0 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? "translate-x-0" : "translate-x-full"} flex w-full flex-col bg-paper shadow-2xl outline-none sm:max-w-[600px]`}
      >
        <header className="flex items-start justify-between px-5 pt-5 sm:px-7">
          <div>
            <p className="font-display text-[30px] leading-none">
              Muse<span className="text-clay">.</span>
            </p>
            <p className="mt-1 text-[12px] text-stone">{merchant.name}&apos;s personal stylist</p>
          </div>
          <button type="button" onClick={shop.close} aria-label="Close" className="flex h-10 w-10 items-center justify-center border border-edge transition hover:border-ink hover:bg-white">
            <CloseIcon size={18} />
          </button>
        </header>
        <nav role="tablist" className="mt-4 flex gap-6 border-b border-line px-5 sm:px-7">
          {tab("muse", "Stylist")}
          {tab("bag", `Bag (${shop.priced.count})`)}
        </nav>

        <div className={`min-h-0 flex-1 flex-col ${shop.view === "muse" ? "flex" : "hidden"}`}>
          <MuseChat onTryOn={shop.openTryOn} />
        </div>
        {shop.view === "bag" && <BagView />}
        {shop.view === "checkout" && <CheckoutView />}
      </section>
    </div>
  );
}
