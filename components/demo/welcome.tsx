"use client";
// The first thing a visitor sees: Muse has a shopper side and a merchant side, told with one real example.
import Link from "next/link";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { MuseMark } from "@/components/muse/muse-mark";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { CloseIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { useDialog } from "@/lib/client/use-dialog";
import { useLocal, writeLocal } from "@/lib/client/local-store";
import { lostLooksHref } from "@/lib/demo-story";
import { inr } from "@/lib/explain";
import type { DemoStory } from "@/lib/merchants/types";
import type { Product } from "@/lib/types";
import { SEEN_WELCOME } from "./seen";

const never = () => () => {};
const CTA = "flex min-h-12 w-full items-center justify-center px-5 text-[15px] font-medium transition";

export function Welcome({ merchantId, story }: { merchantId: string; story: DemoStory }) {
  const [seen, setSeen] = useLocal<boolean>(SEEN_WELCOME, false);
  const inBrowser = useSyncExternalStore(never, () => true, () => false); // only the browser knows whether they've been here
  const shop = useShop();
  const panel = useRef<HTMLDivElement>(null);
  const open = inBrowser && !seen;
  const close = () => setSeen(true);
  useDialog(open, close, panel);
  if (!open) return null;

  const set = story.set.map(getProduct).filter((p): p is Product => !!p);
  const total = set.reduce((n, p) => n + p.price, 0);
  return (
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="welcome-title" className="muse on-dark animate-fade fixed inset-0 z-[120] overflow-y-auto bg-night text-paper outline-none">
      <div className="mx-auto flex min-h-full max-w-[1120px] flex-col justify-center px-4 py-6 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="mt-1 hidden shrink-0 sm:block"><MuseMark size={44} /></span>
            <div>
              <h1 id="welcome-title" className="font-display text-[28px] leading-tight sm:text-[38px]">Muse has two sides</h1>
              <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-paper/80 sm:text-[16px]">
                Shoppers get an AI stylist inside the store. Merchants see what those shoppers couldn&apos;t find, and approve outfits that fix it. Please look at both.
              </p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close and browse the store" className="flex h-11 w-11 shrink-0 items-center justify-center border border-paper/30 hover:border-paper">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          <Side who="For shoppers" title="An AI stylist in the store">
            <div className="flex flex-1 flex-col justify-center gap-3 rounded-2xl bg-linen p-4">
              <p className="max-w-[88%] self-end rounded-[18px] rounded-br-[4px] bg-ink px-4 py-2.5 text-[14px] leading-relaxed text-paper">{story.ask}</p>
              <p className="max-w-[88%] rounded-[18px] rounded-bl-[4px] bg-white px-4 py-2.5 text-[14px] leading-relaxed">
                Nothing fits {inr(story.budget)}. The closest is {inr(story.closest)}, which is <strong className="font-semibold text-alert">{inr(story.closest - story.budget)} over</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                close();
                shop.openMuse(story.ask);
              }}
              className={`${CTA} border border-ink bg-white hover:bg-ink hover:text-paper`}
            >
              Ask Muse this
            </button>
          </Side>

          <Side who="For merchants" title="Muse Studio">
            <div className="flex flex-1 flex-col justify-center rounded-2xl bg-linen p-4">
              <p className="text-[14px] leading-relaxed">Studio shows the merchant requests like that, and suggests a set that fits the budget:</p>
              <div className="mt-3 flex items-center gap-3 sm:gap-4">
                <div className="flex gap-1.5">
                  {set.map((p) => (
                    <span key={p.id} className="relative h-[64px] w-[50px] overflow-hidden sm:h-[76px] sm:w-[62px] rounded-lg bg-studio">
                      <ProductImage product={p} sizes="62px" />
                    </span>
                  ))}
                </div>
                <p className="text-[13px] leading-snug text-graphite">
                  <span className="block text-[22px] font-semibold tabular-nums text-ink">{inr(Math.round(total * (1 - story.discountPct / 100)))}</span>
                  {story.discountPct}% off {inr(total)}, if the merchant approves
                </p>
              </div>
            </div>
            <Link href={lostLooksHref(merchantId, story.occasion, story.budget)} onClick={close} className={`${CTA} rounded-xl bg-clay text-white hover:bg-ink`}>
              Open Muse Studio
            </Link>
          </Side>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[13px] text-paper/75">
          <p>You can switch sides at any time from the bar at the top. Fictional store, demo data. A concept, not a Razorpay product.</p>
          <button type="button" onClick={close} className="min-h-10 underline underline-offset-4 hover:text-paper">
            Just browse the store
          </button>
        </div>
      </div>
    </div>
  );
}

function Side({ who, title, children }: { who: string; title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-3xl bg-paper p-5 text-ink sm:p-6">
      <div>
        <p className="text-[14px] font-medium text-clay">{who}</p>
        <h2 className="font-display text-[24px] leading-tight sm:text-[26px]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function AboutDemo() {
  return (
    <button type="button" onClick={() => writeLocal(SEEN_WELCOME, false)} className="min-h-10 underline-offset-4 hover:text-white hover:underline">
      About this demo
    </button>
  );
}
