"use client";
// The product page's buying column and "complete the look". Prices, stock and sizes all come from the catalogue.
import { useMemo, useState } from "react";
import { LookCard } from "@/components/muse/look-card";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct, products } from "@/lib/catalogue";
import { logEvent } from "@/lib/client/local-store";
import { explainLook, inr } from "@/lib/explain";
import { OCCASIONS } from "@/lib/occasions";
import { buildOutfits } from "@/lib/outfits";
import { applyProfile, recommendSizes, SIZE_GUIDE, sizeFor } from "@/lib/profile";
import type { Brief, LookView, Occasion, Product } from "@/lib/types";
import { stockLeft, Swatch, useAddToBag } from "./product-card";

const GOOD_FOR: Record<Occasion, string> = { engagement: "engagements and weddings", festive: "festive days", office: "the office", date: "dinners and dates", casual: "weekends" };

function Fold({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] tracking-[0.1em] uppercase">
        {title}
        <span aria-hidden className="text-[18px] transition group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="mt-3 text-[14px] leading-relaxed text-graphite">{children}</div>
    </details>
  );
}

function SizeGuide({ product }: { product: Product }) {
  if (product.slot === "footwear")
    return <p>UK sizes 7 to 11. Our shoes run true to size; between sizes, go half a size up.</p>;
  const rows = product.slot === "bottom" ? SIZE_GUIDE.bottoms : SIZE_GUIDE.tops;
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="text-stone">
        <tr>
          <th className="py-1 font-normal">{product.slot === "bottom" ? "Waist" : "Size"}</th>
          <th className="py-1 font-normal">Body weight</th>
          {product.slot !== "bottom" && <th className="py-1 font-normal">Chest</th>}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r) => (
          <tr key={r[0]} className="border-t border-line">
            {r.map((c) => (
              <td key={c} className="py-1.5">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ProductBuyBox({ id }: { id: string }) {
  const p = getProduct(id)!;
  const shop = useShop();
  const add = useAddToBag();
  const mine = sizeFor(p, shop.profile);
  const mineInStock = p.variants.find((v) => v.size === mine && v.stock > 0)?.sku ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const sku = picked ?? mineInStock;
  const variant = p.variants.find((v) => v.sku === sku);
  const soldOut = stockLeft(p) === 0;

  return (
    <div>
      <p className="eyebrow text-stone">{p.category}</p>
      <h1 className="mt-2 font-display text-[40px] leading-[1.02] sm:text-[52px]">{p.name}</h1>
      <p className="mt-3 text-[22px] tabular-nums">{inr(p.price)}</p>
      <p className="text-[12px] text-stone">Inclusive of all taxes</p>

      <p className="mt-6 flex items-center gap-2 text-[14px] capitalize">
        <Swatch colour={p.colour} className="h-4 w-4" /> {p.colour}
        {p.fit && <span className="text-stone normal-case">· {p.fit}</span>}
        {p.fabric && <span className="text-stone normal-case">· {p.fabric}</span>}
      </p>

      <div className="mt-7">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[13px] tracking-[0.1em] uppercase">{p.slot === "footwear" ? "UK size" : p.slot === "bottom" ? "Waist" : "Size"}</p>
          {mine ? (
            <p className="text-[12px] text-moss">
              Your size: {mine}
              {!mineInStock && <span className="text-alert"> (sold out)</span>}
            </p>
          ) : (
            <button type="button" onClick={shop.editProfile} className="text-[12px] text-clay underline underline-offset-4">
              Find my size
            </button>
          )}
        </div>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Size">
          {p.variants.map((v) => (
            <button
              key={v.sku}
              type="button"
              role="radio"
              aria-checked={sku === v.sku}
              disabled={v.stock === 0}
              onClick={() => {
                setPicked(v.sku);
                setNudge(false);
              }}
              className={`relative border py-3 text-[14px] transition disabled:cursor-not-allowed disabled:text-line disabled:line-through ${
                sku === v.sku ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"
              }`}
            >
              {v.size}
              {mine === v.size && sku !== v.sku && v.stock > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-moss" aria-label="your size" />}
            </button>
          ))}
        </div>
        <p className={`mt-2 min-h-[20px] text-[12px] ${nudge ? "text-alert" : "text-stone"}`}>
          {nudge ? "Pick a size first." : variant && variant.stock <= 5 ? `Only ${variant.stock} left in ${variant.size}.` : variant ? "In stock, ships in 2 days." : ""}
        </p>
      </div>

      <div className="mt-3 grid gap-2">
        <button
          type="button"
          disabled={soldOut}
          onClick={() => (sku ? add(p, sku) : setNudge(true))}
          className="bg-ink py-4 text-[13px] tracking-[0.12em] text-paper uppercase transition hover:bg-graphite disabled:opacity-40"
        >
          {soldOut ? "Sold out" : variant ? `Add to bag · Size ${variant.size}` : "Add to bag"}
        </button>
        <button
          type="button"
          onClick={() => shop.openMuse(`Build a complete look around the ${p.name}.`)}
          className="border border-ink py-4 text-[13px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper"
        >
          Style it with Muse
        </button>
      </div>

      <div className="mt-8 border-t border-line">
        <Fold title="Details" open>
          <p>{p.description}</p>
          <ul className="mt-3 space-y-1 text-[13px] text-stone">
            {p.fit && <li>Fit: {p.fit}</li>}
            {p.fabric && <li>Fabric: {p.fabric}</li>}
            <li>Good for: {p.occasions.map((o) => GOOD_FOR[o]).join(", ")}</li>
            <li>Style code: {p.id}</li>
          </ul>
        </Fold>
        <Fold title="Size guide">
          <SizeGuide product={p} />
          {shop.profile ? (
            <p className="mt-3 text-[13px]">
              From your profile ({shop.profile.heightCm} cm, {shop.profile.weightKg} kg) we suggest {recommendSizes(shop.profile)[p.slot === "accessory" ? "top" : p.slot]}.{" "}
              <button type="button" onClick={shop.editProfile} className="text-clay underline underline-offset-4">
                Edit
              </button>
            </p>
          ) : null}
        </Fold>
        <Fold title="Delivery & returns">
          <p>Free delivery above ₹2,999. Ships in 2 working days. Easy 15-day returns and size exchanges.</p>
        </Fold>
        <Fold title="Secure payment">
          <p>UPI, cards, netbanking and EMI, processed by Razorpay.</p>
        </Fold>
      </div>
    </div>
  );
}

/** One complete look built around this piece by the same rules Muse uses, in the shopper's sizes. */
export function CompleteTheLook({ id }: { id: string }) {
  const p = getProduct(id)!;
  const shop = useShop();
  const brief = useMemo<Brief>(() => {
    const base: Brief = {
      // The occasion whose usual dress code is closest to this piece, festive first for festive pieces.
      occasion: p.styles.includes("festive") && p.occasions.includes("festive")
        ? "festive"
        : ([...p.occasions].sort((a, b) => Math.abs(OCCASIONS[a].formality - p.formality) - Math.abs(OCCASIONS[b].formality - p.formality))[0] ?? null),
      budget: null,
      styles: p.styles,
      avoidColours: [],
      formality: p.formality,
      slots: p.slot === "layer" ? ["top", "bottom", "footwear", "layer"] : undefined,
    };
    const withProfile = applyProfile(base, shop.profile);
    // This piece is chosen already; only the other pieces have to come in their size.
    const sizes = { ...withProfile.sizes };
    delete sizes[p.slot];
    return { ...withProfile, sizes };
  }, [p, shop.profile]);

  const initial = useMemo<LookView | null>(() => {
    const pool = products.filter((x) => x.slot !== p.slot || x.id === p.id);
    const outfit = buildOutfits(brief, pool).outfits[0];
    if (!outfit) return null;
    return { ids: outfit.items.map((i) => i.id), title: "Complete the look", note: explainLook(outfit.items, brief).join(" ") };
  }, [p, brief]);
  const [changed, setChanged] = useState<LookView | null>(null);
  const look = changed && changed.ids.includes(p.id) ? changed : initial;
  if (!look) return null;

  return (
    <section className="bg-linen px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="eyebrow text-clay">Styled by Muse</p>
          <h2 className="mt-3 font-display text-[40px] leading-[1] sm:text-[52px]">Complete the look.</h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-graphite">
            Pieces that go with the {p.name.toLowerCase()}
            {shop.profile ? ", all in stock in your sizes" : ""}. Swap anything, try it on, or add the whole look.
          </p>
          {!shop.profile && (
            <button type="button" onClick={shop.editProfile} className="mt-5 text-[13px] text-clay underline underline-offset-4">
              Tell Muse your size for a look that fits
            </button>
          )}
        </div>
        <LookCard
          look={look}
          index={0}
          brief={brief}
          onChange={(next) => setChanged(next)}
          onAdd={(skus) => {
            const refused = shop.add(skus);
            logEvent("add_look", { ids: look.ids, skus, from: "product" });
            shop.notify(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces to your bag.`);
          }}
          onTryOn={(l) => {
            logEvent("try_on", { ids: l.ids });
            shop.openTryOn(l);
          }}
        />
      </div>
    </section>
  );
}
