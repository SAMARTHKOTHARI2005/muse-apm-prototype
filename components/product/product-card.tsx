"use client";
// A product in a grid: opens its page, with quick add in a size on hover (always visible on touch).
import Link from "next/link";
import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { logEvent } from "@/lib/client/local-store";
import { inr } from "@/lib/explain";
import { sizeFor } from "@/lib/profile";
import type { Product } from "@/lib/types";

export const productHref = (p: Product) => `/product/${p.id.toLowerCase()}`;
export const stockLeft = (p: Product) => p.variants.reduce((n, v) => n + v.stock, 0);

const SWATCH: Record<string, string> = {
  white: "#ffffff", ivory: "#f1ead8", beige: "#d9c7a6", tan: "#b9875a", brown: "#5b3a26", black: "#1d1c19", grey: "#9a9a96",
  charcoal: "#45464a", navy: "#1f2a44", "powder blue": "#a9c2df", indigo: "#2b3a67", sage: "#a4b59a", olive: "#5d6438", green: "#25432f",
  teal: "#1f4f55", wine: "#6a2234", maroon: "#7a2a2a", rust: "#b0532b", mustard: "#c99a2e", pink: "#d6a1a0", lavender: "#c2b2dc",
};

export function Swatch({ colour, className = "h-2.5 w-2.5" }: { colour: string; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full ring-1 ring-ink/15 ${className}`} style={{ background: SWATCH[colour] ?? "#ccc" }} />;
}

/** Adds one SKU and says so. Shared by quick add, the product page and "complete the look". */
export function useAddToBag() {
  const shop = useShop();
  return (p: Product, sku: string) => {
    const size = p.variants.find((v) => v.sku === sku)?.size;
    const refused = shop.add([sku]);
    if (refused.length) {
      shop.notify(`Sorry, ${p.name} in ${size} just sold out.`);
      return false;
    }
    logEvent("add_item", { id: p.id, sku });
    shop.notify(`Added ${p.name}, size ${size}.`);
    return true;
  };
}

export function ProductCard({ product: p, priority, dark }: { product: Product; priority?: boolean; dark?: boolean }) {
  const shop = useShop();
  const add = useAddToBag();
  const [picking, setPicking] = useState(false);
  const left = stockLeft(p);
  const soldOut = left === 0;
  const mine = sizeFor(p, shop.profile);

  return (
    <article className="group relative min-w-0">
      <div className="relative aspect-square overflow-hidden bg-studio">
        <Link href={productHref(p)} aria-label={p.name} className="absolute inset-0">
          <ProductImage
            product={p}
            priority={priority}
            sizes="(max-width: 767px) 46vw, (max-width: 1023px) 31vw, 23vw"
            className={`transition-transform duration-700 group-hover:scale-[1.03] ${soldOut ? "opacity-60" : ""}`}
          />
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {soldOut && <span className="bg-paper px-2 py-1 text-[10px] tracking-[0.12em] uppercase">Sold out</span>}
          {!soldOut && left <= 8 && <span className="bg-paper px-2 py-1 text-[10px] tracking-[0.12em] text-alert uppercase">Low stock</span>}
        </div>
        {!soldOut && (
          <div
            className={`absolute inset-x-2 bottom-2 bg-paper/95 backdrop-blur transition md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:focus-within:translate-y-0 md:focus-within:opacity-100 ${picking ? "md:translate-y-0 md:opacity-100" : ""}`}
          >
            {picking ? (
              <div className="p-2">
                <p className="mb-1.5 flex justify-between text-[11px] text-stone">
                  <span>Pick a size</span>
                  <button type="button" onClick={() => setPicking(false)} aria-label="Close sizes" className="hover:text-ink">
                    ×
                  </button>
                </p>
                <div className="flex flex-wrap gap-1">
                  {p.variants.map((v) => (
                    <button
                      key={v.sku}
                      type="button"
                      disabled={v.stock === 0}
                      onClick={() => add(p, v.sku) && setPicking(false)}
                      className={`min-w-9 flex-1 border px-1.5 py-1.5 text-[12px] transition hover:border-ink hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:text-line disabled:line-through disabled:hover:border-line disabled:hover:bg-transparent ${
                        mine === v.size ? "border-ink" : "border-line"
                      }`}
                    >
                      {v.size}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 divide-x divide-line text-[12px] tracking-[0.04em]">
                <button type="button" onClick={() => setPicking(true)} className="px-2 py-2.5 hover:bg-white">
                  Quick add
                </button>
                <button type="button" onClick={() => shop.openMuse(`Build a complete look around the ${p.name}.`)} className="px-2 py-2.5 hover:bg-white">
                  Style it
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <Link href={productHref(p)} className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] group-hover:underline group-hover:underline-offset-4">{p.name}</h3>
          <p className={`mt-0.5 flex items-center gap-1.5 text-[12px] ${dark ? "text-paper/60" : "text-stone"}`}>
            <Swatch colour={p.colour} />
            <span className="truncate">{p.fabric ?? p.colour}</span>
          </p>
        </div>
        <p className="shrink-0 text-[14px] tabular-nums">{inr(p.price)}</p>
      </Link>
    </article>
  );
}
