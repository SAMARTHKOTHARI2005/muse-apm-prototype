"use client";
// One side drawer for Muse, the bag and checkout. Muse stays mounted so the conversation survives a trip to the bag.
import { useRef, useState, type CSSProperties } from "react";
import { useDialog } from "@/lib/client/use-dialog";
import Link from "next/link";
import { Figure } from "@/components/avatar/figure";
import { BagAside } from "@/components/avatar/bag-figure";
import { roomHref } from "@/components/avatar/figure-sheet";
import { MuseChat } from "@/components/muse/muse-chat";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { BLANK_PROFILE } from "@/lib/profile";
import { BagView } from "./bag-view";
import { CheckoutView } from "./checkout-view";
import { useShop } from "./shop-provider";
import { useStore } from "./store-context";
import { CloseIcon } from "@/components/ui/icons";

export function ShopDrawer() {
  const { merchant, settings, assistant } = useStore();
  const { widget } = settings;
  const left = widget.side === "left";
  const shop = useShop();
  const { close } = shop;
  const tryOn = shop.tryOn;
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const open = shop.view !== "closed";

  /** What to show while the drawer slides shut. */
  const [view, setView] = useState<"muse" | "bag" | "checkout">("muse");

  if (open && !mounted) setMounted(true); // mount on first open, then keep Muse alive
  if (shop.view !== "closed" && shop.view !== view) setView(shop.view);
  const muse = view === "muse";

  // While try-on is open on top, Escape belongs to it.
  useDialog(open, () => !tryOn && !shop.fitting && close(), panel);

  if (!mounted) return null;

  const tab = (id: "muse" | "bag", label: string) => {
    const on = id === "muse" ? muse : !muse;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => (id === "muse" ? shop.openMuse() : shop.openBag())}
        className={`relative min-h-11 rounded-none text-[14px] transition ${on ? "" : "opacity-70 hover:opacity-100"}`}
      >
        {label}
        {on && <span className={`absolute inset-x-0 -bottom-px h-0.5 ${muse ? "bg-gilt" : "bg-ink"}`} />}
      </button>
    );
  };

  return (
    <div data-mode={widget.mode} data-font={widget.font} style={{ "--panel": `${widget.width}px`, "--store-display": merchant.theme["--font-display"] ?? "var(--font-serif), ui-serif, Georgia, serif" } as CSSProperties} className={`fixed inset-0 z-[100] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={shop.close} className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      {shop.view === "bag" && settings.tryOn && <BagAside />}
      {shop.view === "muse" && settings.tryOn && shop.wearing.length > 0 && !shop.paused && (
        <aside aria-label="The look on your figure" className={`muse animate-fade absolute inset-y-0 ${left ? "left-(--panel)" : "right-(--panel)"} hidden w-[min(420px,calc(100vw-var(--panel)-40px))] flex-col bg-paper min-[1100px]:flex`}>
          <Figure ids={shop.wearing} profile={shop.profile ?? BLANK_PROFILE} className="min-h-0 flex-1" />
          <div className="border-t border-line bg-paper px-5 py-4 text-ink">
            <Link href={roomHref(shop.wearing)} onClick={shop.close} className="text-[13px] underline underline-offset-4 hover:text-clay">
              Open in the dressing room
            </Link>
            <p className="mt-1 text-[12px] leading-relaxed text-stone">A style preview, not a fit prediction. Sides and back are rebuilt from the front photo.</p>
          </div>
        </aside>
      )}
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${assistant} and your bag`}
        className={`${muse ? "muse" : ""} absolute inset-y-0 ${left ? "left-0" : "right-0"} transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? "translate-x-0" : left ? "-translate-x-full" : "translate-x-full"} flex w-full flex-col bg-paper text-ink shadow-2xl outline-none sm:max-w-(--panel)`}
      >
        {/* Muse keeps its own look; the bag and checkout belong to the store. */}
        <div className={muse ? "on-dark bg-night text-paper" : "border-b border-line"}>
          <header className="flex items-center justify-between gap-4 px-5 pt-4 sm:px-7">
            {muse ? (
              <div className="flex items-center gap-3">
                <AssistantMark size={40} busy={shop.thinking} />
                <div>
                  <p className="text-[19px] font-medium leading-tight tracking-[-0.02em]">{assistant}</p>
                  <p className="text-[13px] text-paper/75">{shop.thinking ? "Working on it" : `Your AI stylist at ${merchant.name}, by Razorpay`}</p>
                </div>
              </div>
            ) : (
              <p className="font-display text-[30px] leading-none">{view === "checkout" ? "Checkout" : "Your bag"}</p>
            )}
            <button type="button" onClick={shop.close} aria-label="Close" className={`flex h-11 w-11 items-center justify-center border transition ${muse ? "border-paper/30 hover:border-paper" : "border-edge hover:border-ink hover:bg-white"}`}>
              <CloseIcon size={18} />
            </button>
          </header>
          <nav role="tablist" className="mt-2 flex gap-6 px-5 sm:px-7">
            {tab("muse", "Stylist")}
            {tab("bag", `Bag (${shop.priced.count})`)}
          </nav>
        </div>

        <div className={`min-h-0 flex-1 flex-col ${muse ? "flex" : "hidden"}`}>
          <MuseChat onTryOn={shop.openTryOn} />
        </div>
        {view === "bag" && <BagView />}
        {view === "checkout" && <CheckoutView />}
      </section>
    </div>
  );
}
