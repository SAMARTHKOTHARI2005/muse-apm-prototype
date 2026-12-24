"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { products } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import type { Product } from "@/lib/types";

export function HeaderActions() {
  const shop = useShop();
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <button
        type="button"
        onClick={() => shop.openMuse()}
        className="hidden items-center gap-2 rounded-full border border-ink px-4 py-2 text-[12px] tracking-[0.08em] uppercase transition hover:bg-ink hover:text-paper sm:flex"
      >
        <span className="font-display text-[15px] normal-case tracking-normal">M</span> Style with Muse
      </button>
      <button type="button" onClick={shop.openBag} className="text-[12px] tracking-[0.12em] uppercase hover:opacity-60">
        Bag ({shop.priced.count})
      </button>
    </div>
  );
}

const HERO_PROMPTS = ["A friend's engagement, under ₹5,000", "Sangeet in ivory or sage", "Monday presentation, not stiff"];

export function HeroPrompt() {
  const shop = useShop();
  const [text, setText] = useState("");
  return (
    <div className="mt-9 max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          shop.openMuse(text.trim() || undefined);
          setText("");
        }}
        className="flex items-center gap-2 border border-ink/25 bg-white/80 p-1.5 pl-5 backdrop-blur transition focus-within:border-ink"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Where are you headed? e.g. a friend's engagement"
          aria-label="Tell Muse what you're dressing for"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-stone"
        />
        <button type="submit" className="shrink-0 bg-ink px-5 py-3 text-[12px] tracking-[0.1em] text-paper uppercase transition hover:bg-graphite">
          Ask Muse
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {HERO_PROMPTS.map((p) => (
          <button key={p} type="button" onClick={() => shop.openMuse(p)} className="text-[13px] text-graphite underline decoration-line underline-offset-4 hover:decoration-ink">
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

const FILTERS: { label: string; match: (p: Product) => boolean }[] = [
  { label: "All", match: () => true },
  { label: "Shirts & tees", match: (p) => p.slot === "top" && !/kurta/i.test(p.name) },
  { label: "Festive", match: (p) => /kurta|nehru|kolhapuri|pocket square/i.test(p.name) },
  { label: "Trousers", match: (p) => p.slot === "bottom" },
  { label: "Layers", match: (p) => p.slot === "layer" },
  { label: "Shoes", match: (p) => p.slot === "footwear" },
  { label: "Accessories", match: (p) => p.slot === "accessory" },
];

export function CollectionGrid() {
  const shop = useShop();
  const [filter, setFilter] = useState(0);
  const shown = useMemo(() => products.filter((p) => p.active && FILTERS[filter].match(p)), [filter]);

  return (
    <>
      <div className="no-scrollbar -mx-4 mb-8 flex gap-1.5 overflow-x-auto px-4" role="tablist" aria-label="Filter the collection">
        {FILTERS.map((f, i) => (
          <button
            key={f.label}
            type="button"
            role="tab"
            aria-selected={filter === i}
            onClick={() => setFilter(i)}
            className={`shrink-0 rounded-full border px-4 py-2 text-[13px] transition ${filter === i ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((p) => {
          const soldOut = !p.variants.some((v) => v.stock > 0);
          return (
            <article key={p.id} className="group min-w-0">
              <div className="relative aspect-[4/5] overflow-hidden bg-sand">
                <ProductImage product={p} sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 23vw" className="transition-transform duration-700 group-hover:scale-[1.03]" />
                {soldOut && <span className="absolute left-2 top-2 bg-paper px-2 py-1 text-[11px] tracking-[0.1em] uppercase">Sold out</span>}
                {!soldOut && (
                  <button
                    type="button"
                    onClick={() => shop.openMuse(`Build a complete look around the ${p.colour} ${p.name}.`)}
                    className="absolute inset-x-2 bottom-2 translate-y-1 bg-paper/95 px-3 py-2.5 text-[12px] tracking-[0.06em] opacity-0 backdrop-blur transition group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 max-md:translate-y-0 max-md:opacity-100"
                  >
                    Style it with Muse →
                  </button>
                )}
              </div>
              <div className="mt-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[14px]">{p.name}</h3>
                  <p className="text-[13px] capitalize text-stone">{p.colour}</p>
                </div>
                <p className="shrink-0 text-[14px] tabular-nums">{inr(p.price)}</p>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function MuseCta({ label, className }: { label: string; className: string }) {
  const shop = useShop();
  return (
    <button type="button" onClick={() => shop.openMuse()} className={className}>
      {label}
    </button>
  );
}

export function FloatingMuse() {
  const shop = useShop();
  if (shop.view !== "closed" || shop.paused) return null;
  return (
    <button
      type="button"
      onClick={() => shop.openMuse()}
      aria-label="Style with Muse"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full bg-ink py-2.5 pl-2.5 pr-5 text-paper shadow-[0_12px_40px_-12px_rgba(0,0,0,0.5)] transition hover:-translate-y-0.5"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-paper font-display text-[20px] text-ink">M</span>
      <span className="text-left">
        <span className="block text-[13px]">Style with Muse</span>
        <span className="block text-[11px] text-paper/60">Your personal stylist</span>
      </span>
    </button>
  );
}

export function PrototypeBar() {
  return (
    <div className="fixed bottom-5 left-16 z-40 hidden items-center gap-1 rounded-full border border-line bg-paper/90 p-1 text-[12px] shadow-sm backdrop-blur md:flex">
      <span className="px-3 text-stone">Razorpay Muse prototype</span>
      <span className="rounded-full bg-ink px-3 py-1.5 text-paper">Storefront</span>
      <Link href="/studio" className="rounded-full px-3 py-1.5 hover:bg-sand">
        Merchant Studio →
      </Link>
    </div>
  );
}
