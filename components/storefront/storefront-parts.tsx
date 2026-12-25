"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

const HERO_PROMPTS = ["A friend's engagement, under ₹5,000", "Cousin's sangeet, kurta under ₹4,000", "Client presentation, not stiff"];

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
  { label: "Shirts", match: (p) => p.category === "Shirts" },
  { label: "Polos", match: (p) => p.category === "Polos" },
  { label: "Kurtas", match: (p) => p.category === "Kurtas" },
  { label: "Trousers & jeans", match: (p) => p.slot === "bottom" },
  { label: "Blazers & jackets", match: (p) => p.slot === "layer" },
  { label: "Shoes", match: (p) => p.slot === "footwear" },
  { label: "Festive", match: (p) => p.styles.includes("festive") },
];

const FILTER_EVENT = "ut:filter";

/** Jumps to the collection with a filter applied. Used by the category rail and the header. */
export function showCollection(label: string) {
  window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: label }));
  document.getElementById("collection")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const SWATCH: Record<string, string> = {
  white: "#ffffff", ivory: "#f1ead8", beige: "#d9c7a6", tan: "#b9875a", brown: "#5b3a26", black: "#1d1c19", grey: "#9a9a96",
  charcoal: "#45464a", navy: "#1f2a44", "powder blue": "#a9c2df", indigo: "#2b3a67", sage: "#a4b59a", olive: "#5d6438", green: "#25432f",
  teal: "#1f4f55", wine: "#6a2234", maroon: "#7a2a2a", rust: "#b0532b", mustard: "#c99a2e", pink: "#d6a1a0", lavender: "#c2b2dc",
};

export function Swatch({ colour }: { colour: string }) {
  return <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-ink/15" style={{ background: SWATCH[colour] ?? "#ccc" }} />;
}

const stockLeft = (p: Product) => p.variants.reduce((n, v) => n + v.stock, 0);

export function CollectionGrid() {
  const shop = useShop();
  const [filter, setFilter] = useState(0);
  const [limit, setLimit] = useState(16);
  const shown = useMemo(() => products.filter((p) => p.active && FILTERS[filter].match(p)), [filter]);

  useEffect(() => {
    const onFilter = (e: Event) => {
      const i = FILTERS.findIndex((f) => f.label === (e as CustomEvent<string>).detail);
      if (i >= 0) {
        setFilter(i);
        setLimit(16);
      }
    };
    window.addEventListener(FILTER_EVENT, onFilter);
    return () => window.removeEventListener(FILTER_EVENT, onFilter);
  }, []);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Filter the collection">
          {FILTERS.map((f, i) => (
            <button
              key={f.label}
              type="button"
              role="tab"
              aria-selected={filter === i}
              onClick={() => {
                setFilter(i);
                setLimit(16);
              }}
              className={`shrink-0 rounded-full border px-4 py-2 text-[13px] transition ${filter === i ? "border-ink bg-ink text-paper" : "border-line bg-paper/60 hover:border-ink"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-stone tabular-nums">{shown.length} pieces</p>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
        {shown.slice(0, limit).map((p, i) => {
          const left = stockLeft(p);
          const soldOut = left === 0;
          return (
            <article key={p.id} className="group min-w-0">
              <div className="relative aspect-[4/5] overflow-hidden bg-studio">
                <ProductImage product={p} priority={i < 4} sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 23vw" className={`transition-transform duration-700 group-hover:scale-[1.03] ${soldOut ? "opacity-60" : ""}`} />
                <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
                  {soldOut && <span className="bg-paper px-2 py-1 text-[10px] tracking-[0.12em] uppercase">Sold out</span>}
                  {!soldOut && left <= 8 && <span className="bg-paper px-2 py-1 text-[10px] tracking-[0.12em] text-alert uppercase">Low stock</span>}
                </div>
                {!soldOut && (
                  <button
                    type="button"
                    onClick={() => shop.openMuse(`Build a complete look around the ${p.name}.`)}
                    className="absolute inset-x-2 bottom-2 translate-y-1 bg-paper/95 px-3 py-2.5 text-[12px] tracking-[0.06em] opacity-0 backdrop-blur transition group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 max-md:translate-y-0 max-md:opacity-100"
                  >
                    Style it with Muse →
                  </button>
                )}
              </div>
              <div className="mt-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[14px]">{p.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-stone">
                    <Swatch colour={p.colour} />
                    <span className="truncate">{p.fabric ?? p.colour}</span>
                  </p>
                </div>
                <p className="shrink-0 text-[14px] tabular-nums">{inr(p.price)}</p>
              </div>
            </article>
          );
        })}
      </div>
      {shown.length > limit && (
        <div className="mt-14 flex flex-col items-center gap-3">
          <p className="text-[13px] text-stone">
            Showing {limit} of {shown.length}
          </p>
          <button type="button" onClick={() => setLimit((n) => n + 16)} className="border border-ink px-8 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper">
            Load more
          </button>
        </div>
      )}
    </>
  );
}

const CATEGORY_TILES = [
  { label: "Shirts", id: "UT-SH-13" },
  { label: "Kurtas", id: "UT-KU-05" },
  { label: "Polos", id: "UT-PO-02" },
  { label: "Trousers & jeans", id: "UT-TR-04" },
  { label: "Blazers & jackets", id: "UT-BZ-06" },
  { label: "Shoes", id: "UT-FW-07" },
];

export function CategoryRail() {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-6">
      {CATEGORY_TILES.map((c) => {
        const p = products.find((x) => x.id === c.id)!;
        const count = products.filter((x) => x.active && FILTERS.find((f) => f.label === c.label)!.match(x)).length;
        return (
          <button key={c.label} type="button" onClick={() => showCollection(c.label)} className="group w-[42vw] shrink-0 snap-start self-start text-left sm:w-auto">
            <div className="relative aspect-[4/5] overflow-hidden bg-studio">
              <ProductImage product={p} sizes="(max-width: 639px) 42vw, (max-width: 1023px) 31vw, 15vw" className="transition-transform duration-700 group-hover:scale-[1.05]" />
            </div>
            <p className="mt-3 flex items-baseline justify-between gap-2 text-[12px] tracking-[0.14em] uppercase">
              <span>{c.label}</span>
              <span className="tracking-normal text-stone tabular-nums">{count}</span>
            </p>
          </button>
        );
      })}
    </div>
  );
}

const HERO_LOOK = ["UT-KU-05", "UT-TR-10", "UT-FW-12"];

/** A real look from the catalogue, priced by code, as the hero image. */
export function HeroLook() {
  const shop = useShop();
  const [lead, bottom, shoes] = HERO_LOOK.map((id) => products.find((p) => p.id === id)!);
  const total = lead.price + bottom.price + shoes.price;
  return (
    <figure className="relative">
      <div className="grid aspect-[5/4] grid-cols-[1.35fr_1fr] gap-2 sm:gap-3">
        <div className="relative overflow-hidden bg-studio">
          <ProductImage product={lead} priority sizes="(max-width: 1023px) 55vw, 30vw" />
        </div>
        <div className="grid grid-rows-2 gap-2 sm:gap-3">
          <div className="relative overflow-hidden bg-studio">
            <ProductImage product={bottom} priority sizes="(max-width: 1023px) 40vw, 20vw" className="object-top" />
          </div>
          <div className="relative overflow-hidden bg-studio">
            <ProductImage product={shoes} priority sizes="(max-width: 1023px) 40vw, 20vw" className="scale-[1.12]" />
          </div>
        </div>
      </div>
      <figcaption className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4">
        <div>
          <p className="eyebrow text-stone">Styled by Muse · the sangeet look</p>
          <p className="mt-1.5 text-[14px] text-graphite">
            {lead.name}, {bottom.name.toLowerCase()}, {shoes.name.toLowerCase()} · <span className="tabular-nums text-ink">{inr(total)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => shop.openMuse("A sangeet look like the bottle green embroidered kurta, under ₹6,000")}
          className="text-[12px] tracking-[0.12em] uppercase underline underline-offset-4 hover:opacity-60"
        >
          Style me like this →
        </button>
      </figcaption>
    </figure>
  );
}

const FESTIVE_IDS = ["UT-KU-11", "UT-KU-09", "UT-BZ-08", "UT-KU-13"];

export function FestiveEdit() {
  const shop = useShop();
  const items = FESTIVE_IDS.map((id) => products.find((p) => p.id === id)!);
  return (
    <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:items-end">
      <div>
        <p className="eyebrow text-[#c8b79c]">The festive edit</p>
        <h2 className="mt-4 font-display text-[44px] leading-[0.98] sm:text-[60px]">
          Sangeet to
          <br />
          <em>Diwali dinner.</em>
        </h2>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-paper/70">Embroidered kurtas, a bandhgala and hand-finished juttis. Tell Muse the function and the budget; it does the pairing.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => shop.openMuse("Something festive for a sangeet, kurta please, under ₹5,000")} className="bg-paper px-6 py-3.5 text-[12px] tracking-[0.12em] text-ink uppercase transition hover:bg-sand">
            Build a festive look
          </button>
          <button type="button" onClick={() => showCollection("Festive")} className="border border-paper/40 px-6 py-3.5 text-[12px] tracking-[0.12em] uppercase transition hover:border-paper">
            Shop festive
          </button>
        </div>
      </div>
      <div className="no-scrollbar -mx-6 flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
        {items.map((p) => (
          <button key={p.id} type="button" onClick={() => shop.openMuse(`Build a complete look around the ${p.name}.`)} className="group w-[58vw] shrink-0 snap-start self-start text-left sm:w-auto">
            <div className="relative aspect-[4/5] overflow-hidden bg-studio">
              <ProductImage product={p} sizes="(max-width: 639px) 58vw, 20vw" className="transition-transform duration-700 group-hover:scale-[1.04]" />
            </div>
            <p className="mt-3 truncate text-[14px]">{p.name}</p>
            <p className="text-[13px] tabular-nums text-paper/60">{inr(p.price)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function NavLinks() {
  return (
    <>
      {["Shirts", "Kurtas", "Shoes", "Festive"].map((l) => (
        <button key={l} type="button" onClick={() => showCollection(l)} className="tracking-[0.12em] uppercase hover:opacity-60">
          {l}
        </button>
      ))}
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
