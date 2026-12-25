"use client";
// The product page's buying column and "complete the look". Prices, stock and sizes all come from the catalogue.
import { garmentFor } from "@/lib/figure";
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { roomHref } from "@/components/avatar/figure-sheet";
import { LookCard } from "@/components/muse/look-card";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { getProduct } from "@/lib/catalogue";
import { recommendableWith } from "@/lib/merchants/settings";
import { readLocal, useLocal, writeLocal } from "@/lib/client/local-store";
import { explainLook, inr } from "@/lib/explain";
import { OCCASIONS } from "@/lib/occasions";
import { buildOutfits } from "@/lib/outfits";
import { applyProfile, SIZE_NOTE, sizeFor, sizeGuide } from "@/lib/profile";
import type { Brief, LookView, Occasion, Product } from "@/lib/types";
import { ProductCard, stockLeft, Swatch, useAddToBag, WishButton } from "./product-card";
import { CheckIcon, PlusIcon, RulerIcon, TruckIcon } from "@/components/ui/icons";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const GOOD_FOR: Record<Occasion, string> = { engagement: "engagements and weddings", festive: "festive days", office: "the office", date: "dinners and dates", casual: "weekends" };

function Fold({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] tracking-[0.1em] uppercase">
        {title}
        <PlusIcon size={18} className="transition-transform duration-200 group-open:rotate-45" />
      </summary>
      <div className="mt-3 text-[14px] leading-relaxed text-graphite">{children}</div>
    </details>
  );
}

function SizeGuide({ product }: { product: Product }) {
  const { merchant } = useStore();
  const [small, large] = merchant.sizing.shoes;
  if (product.slot === "footwear")
    return <p>UK sizes {small} to {large}. Our shoes run true to size; between sizes, go half a size up.</p>;
  const rows = sizeGuide(merchant.sizing, product.slot);
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="text-stone">
        <tr>
          <th className="py-1 font-normal">{cap(merchant.sizing.words[product.slot === "bottom" ? "bottom" : "top"])}</th>
          <th className="py-1 font-normal">{product.slot === "bottom" ? "Waist" : "Chest"}, inches</th>
          <th className="py-1 font-normal">cm</th>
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
  const { merchant, keys, log, settings } = useStore();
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
  const ctaRef = useRef<HTMLDivElement>(null);
  const sizesRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Remember what they looked at, for "Recently viewed".
  useEffect(() => {
    const seen = readLocal<string[]>(keys.recent, []);
    writeLocal(keys.recent, [p.id, ...seen.filter((x) => x !== p.id)].slice(0, 12));
    if (seen[0] !== p.id) log("product_viewed", { id: p.id });
  }, [p.id, keys, log]);

  const addNow = () => {
    if (sku) return void add(p, sku);
    setNudge(true);
    sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div>
      <p className="eyebrow text-stone">{p.category}</p>
      <h1 className="mt-2 font-display text-[40px] leading-[1.02] sm:text-[52px]">{p.name}</h1>
      <p className="mt-3 text-[22px] tabular-nums">{inr(p.price)}{p.compareAt && <span className="ml-3 text-[16px] text-stone line-through">{inr(p.compareAt)}</span>}</p>
      <p className="text-[12px] text-stone">Inclusive of all taxes</p>

      <p className="mt-6 flex items-center gap-2 text-[14px] capitalize">
        <Swatch colour={p.colour} className="h-4 w-4" /> {p.colour}
        {p.fit && <span className="text-stone normal-case">· {p.fit}</span>}
        {p.fabric && <span className="text-stone normal-case">· {p.fabric}</span>}
      </p>

      <div ref={sizesRef} className="mt-7 scroll-mt-28">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[13px] tracking-[0.1em] uppercase">{p.slot === "footwear" ? "UK size" : merchant.sizing.words[p.slot === "bottom" ? "bottom" : "top"]}</p>
          {mine ? (
            <p className="text-[12px] text-moss">
              Your size: {mine}
              {!mineInStock && <span className="text-alert"> (sold out)</span>}
            </p>
          ) : (
            <button type="button" onClick={() => shop.editProfile("sizes")} className="text-[12px] text-clay underline underline-offset-4">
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
              className={`relative border py-3 text-[14px] transition disabled:cursor-not-allowed disabled:text-stone/50 disabled:line-through ${
                sku === v.sku ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"
              }`}
            >
              {v.size}
              {mine === v.size && sku !== v.sku && v.stock > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-moss" aria-label="your size" />}
            </button>
          ))}
        </div>
        <p role={nudge ? "alert" : undefined} className={`mt-2 min-h-[20px] text-[13px] ${nudge ? "text-alert" : "text-stone"}`}>
          {nudge ? "Pick a size first." : variant && variant.stock <= 5 ? `Only ${variant.stock} left in ${variant.size}.` : variant ? "In stock, ships in 2 days." : ""}
        </p>
      </div>

      <div ref={ctaRef} className="mt-3 grid gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={soldOut}
            onClick={addNow}
            className="min-h-12 flex-1 bg-ink py-4 text-[13px] tracking-[0.12em] text-paper uppercase transition hover:bg-graphite active:scale-[0.99] disabled:opacity-40"
          >
            {soldOut ? "Sold out" : variant ? `Add to bag · Size ${variant.size}` : "Add to bag"}
          </button>
          <WishButton product={p} large className="h-auto min-h-12 w-14 rounded-none" />
        </div>
        <button
          type="button"
          onClick={() => shop.openMuse(`Build a complete look around the ${p.name}.`, p.id)}
          className="flex min-h-12 items-center justify-center gap-2 border border-ink py-4 text-[13px] tracking-[0.12em] uppercase transition hover:bg-ink hover:text-paper"
        >
          <AssistantMark size={20} /> Style it with <AssistantName />
        </button>
        {settings.tryOn && garmentFor(p.id) && (
          <Link href={roomHref([p.id])} className="flex min-h-12 items-center justify-center border border-edge text-[14px] transition hover:border-ink">
            Try it on
          </Link>
        )}
      </div>

      <ul className="mt-5 grid gap-2.5 text-[14px] text-graphite sm:grid-cols-3 sm:gap-3">
        <li className="flex items-center gap-2">
          <TruckIcon size={18} className="shrink-0 text-stone" /> Free delivery over {inr(merchant.delivery.freeOver)}
        </li>
        <li className="flex items-center gap-2">
          <RulerIcon size={18} className="shrink-0 text-stone" /> Free size exchange
        </li>
        <li className="flex items-center gap-2">
          <CheckIcon size={18} className="shrink-0 text-stone" /> Pay with Razorpay
        </li>
      </ul>

      {/* Phones: once the main button scrolls away, keep buying one tap away. */}
      {!soldOut && (
        <div
          aria-hidden={!stuck}
          inert={!stuck}
          className={`fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur transition-transform duration-300 lg:hidden ${stuck ? "translate-y-0" : "translate-y-full"}`}
          style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px]">{p.name}</p>
            <p className="text-[13px] tabular-nums text-stone">
              {inr(p.price)}
              {variant ? ` · Size ${variant.size}` : ""}
            </p>
          </div>
          <button type="button" onClick={addNow} className="min-h-12 shrink-0 bg-ink px-5 text-[13px] tracking-[0.1em] text-paper uppercase">
            {variant ? "Add to bag" : "Pick a size"}
          </button>
        </div>
      )}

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
          {mine ? (
            <p className="mt-3 text-[13px]">
              From the sizes in your profile we suggest {mine}. {SIZE_NOTE}{" "}
              <button type="button" onClick={() => shop.editProfile("sizes")} className="text-clay underline underline-offset-4">
                Edit
              </button>
            </p>
          ) : null}
        </Fold>
        <Fold title="Delivery & returns">
          <p>Free delivery above {inr(merchant.delivery.freeOver)}. Ships in 2 working days. Easy {merchant.delivery.returnsDays}-day returns and size exchanges.</p>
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
  const { merchant, log } = useStore();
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
    const withProfile = applyProfile(base, shop.styling, merchant.sizing);
    // This piece is chosen already; only the other pieces have to come in their size.
    const sizes = { ...withProfile.sizes };
    delete sizes[p.slot];
    return { ...withProfile, sizes };
  }, [p, shop.styling, merchant]);

  const initial = useMemo<LookView | null>(() => {
    const pool = recommendableWith(merchant, p).filter((x) => x.slot !== p.slot || x.id === p.id);
    const outfit = buildOutfits(brief, pool).outfits[0];
    if (!outfit) return null;
    return { ids: outfit.items.map((i) => i.id), title: "Complete the look", note: explainLook(outfit.items, brief).join(" ") };
  }, [p, brief, merchant]);
  const [changed, setChanged] = useState<LookView | null>(null);
  const look = changed && changed.ids.includes(p.id) ? changed : initial;
  if (!look) return null;

  return (
    <section className="bg-linen px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="flex items-center gap-2 text-[14px] text-graphite"><AssistantMark size={20} /> Styled by <AssistantName /></p>
          <h2 className="mt-3 font-display text-[40px] leading-[1] sm:text-[52px]">Complete the look.</h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-graphite">
            Pieces that go with the {p.name.toLowerCase()}
            {Object.keys(brief.sizes ?? {}).length ? ", in stock in your sizes" : ""}. Swap anything, try it on, or add the whole look.
          </p>
          {!shop.profile && (
            <button type="button" onClick={() => shop.editProfile("sizes")} className="mt-5 text-[13px] text-clay underline underline-offset-4">
              Tell <AssistantName /> your size for a look that fits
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
            log("add_look", { ids: look.ids, skus, from: "product" });
            shop.notify(refused.length ? "Some sizes just sold out and weren't added." : `Added ${skus.length} pieces to your bag.`, look.ids);
          }}
          onTryOn={(l) => {
            log("try_on", { ids: l.ids });
            shop.openTryOn(l);
          }}
        />
      </div>
    </section>
  );
}

const NO_RECENT: string[] = [];

/** The last few products they opened, newest first, not counting this one. */
export function RecentlyViewed({ id }: { id: string }) {
  const { keys } = useStore();
  const [recent] = useLocal<string[]>(keys.recent, NO_RECENT);
  const items = recent
    .filter((x) => x !== id)
    .map((x) => getProduct(x))
    .filter((p): p is Product => !!p)
    .slice(0, 4);
  if (items.length < 2) return null;
  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-20 sm:px-8">
      <h2 className="mb-8 font-display text-[36px] leading-none sm:text-[44px]">Recently viewed</h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
        {items.map((r) => (
          <ProductCard key={r.id} product={r} />
        ))}
      </div>
    </section>
  );
}
