"use client";
// The bag: change sizes and pieces, see what would finish the look, or go back to styling. Nothing here is lost on the way.
import { AssistantName } from "@/components/muse/assistant-name";
import { AssistantMark } from "@/components/muse/assistant-mark";
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { ArrowRightIcon } from "@/components/ui/icons";
import type { CartRow } from "@/lib/cart";
import { inr } from "@/lib/explain";
import { CORE_SLOTS } from "@/lib/garments";
import { recommendableWith } from "@/lib/merchants/settings";
import { buildOutfits } from "@/lib/outfits";
import { applyProfile, recommendSizes } from "@/lib/profile";
import { alternatives } from "@/lib/swaps";
import { briefAround } from "@/lib/turn";
import type { Product } from "@/lib/types";
import { useShop } from "./shop-provider";
import { useStore } from "./store-context";

/** Their size if it's in stock, else the only size there is, else nothing: they choose. */
function useSkuFor() {
  const { merchant } = useStore();
  const shop = useShop();
  const mine = shop.profile ? recommendSizes(shop.profile, merchant.sizing) : {};
  return (p: Product, like?: string) => {
    const open = p.variants.filter((v) => v.stock > 0);
    const want = mine[p.slot as keyof typeof mine];
    return (open.find((v) => v.size === want) ?? open.find((v) => v.size === like) ?? (open.length === 1 ? open[0] : undefined))?.sku ?? null;
  };
}

function SizePick({ product, onPick }: { product: Product; onPick: (sku: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Size for ${product.name}`}>
      {product.variants.map((v) => (
        <button key={v.sku} type="button" disabled={!v.stock} onClick={() => onPick(v.sku)} className="min-h-10 min-w-10 border border-edge px-2 text-[13px] hover:border-ink disabled:text-stone/50 disabled:line-through">{v.size}</button>
      ))}
    </div>
  );
}

function Row({ row: r }: { row: CartRow }) {
  const { merchant, log } = useStore();
  const shop = useShop();
  const skuFor = useSkuFor();
  const [replacing, setReplacing] = useState(false);
  const [picking, setPicking] = useState<Product | null>(null);
  const others = shop.priced.rows.map((x) => x.product).filter((p) => p.slot !== r.product.slot);
  const ids = [r.product.id, ...new Map(others.map((p) => [p.slot, p.id])).values()];
  const options = replacing ? alternatives(ids, 0, applyProfile(briefAround(r.product), shop.styling, merchant.sizing), 8).options : [];

  const swap = (p: Product, sku: string) => {
    if (!shop.replace(r.sku, sku)) return shop.notify(`${p.name} just sold out in that size.`);
    log("swap", { from: r.product.id, to: p.id, with: ids.slice(1), at: "bag" });
    setReplacing(false);
    setPicking(null);
  };

  return (
    <li className="py-4">
      <div className="flex gap-4">
        <div className="relative h-28 w-24 shrink-0 overflow-hidden bg-studio">
          <ProductImage product={r.product} sizes="96px" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex justify-between gap-3">
            <p className="text-[15px] leading-snug">{r.product.name}</p>
            <p className="text-[15px] tabular-nums">{inr(r.lineTotal)}</p>
          </div>
          <p className="text-[13px] text-stone">
            <span className="capitalize">{r.product.colour}</span>
            {r.qty > 1 && <> · {inr(r.product.price)} each</>}
            {" · "}
            <span className={r.variant.stock <= 5 ? "text-clay" : "text-moss"}>{r.variant.stock <= 5 ? `Only ${r.variant.stock} left` : "In stock"}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <label className="text-[13px]">
              <span className="sr-only">Size of {r.product.name}</span>
              <select value={r.sku} onChange={(e) => { if (!shop.replace(r.sku, e.target.value)) shop.notify("That size just sold out."); }} className="min-h-10 border border-line bg-white px-2">
                {r.product.variants.map((v) => <option key={v.sku} value={v.sku} disabled={!v.stock}>Size {v.size}{v.stock ? "" : " (sold out)"}</option>)}
              </select>
            </label>
            <div className="flex items-center border border-line">
              <button type="button" aria-label={`One fewer ${r.product.name}`} onClick={() => shop.setQty(r.sku, r.qty - 1)} className="h-10 w-10 hover:bg-sand">−</button>
              <span className="w-6 text-center text-[13px] tabular-nums">{r.qty}</span>
              <button type="button" aria-label={`One more ${r.product.name}`} disabled={r.qty >= r.variant.stock} onClick={() => shop.setQty(r.sku, r.qty + 1)} className="h-10 w-10 hover:bg-sand disabled:opacity-30">+</button>
            </div>
            <button type="button" aria-expanded={replacing} aria-label={`Replace ${r.product.name}`} onClick={() => { setReplacing(!replacing); setPicking(null); }} className="min-h-10 text-[13px] text-clay underline-offset-4 hover:underline">{replacing ? "Close" : "Replace"}</button>
            <button type="button" aria-label={`Remove ${r.product.name}`} onClick={() => { log("piece_removed", { id: r.product.id, at: "bag" }); shop.setQty(r.sku, 0); }} className="min-h-10 text-[13px] text-stone underline-offset-4 hover:underline">Remove</button>
          </div>
        </div>
      </div>
      {replacing && (picking ? (
        <div className="mt-3 text-[13px]"><p>Which size of the {picking.name}?</p><SizePick product={picking} onPick={(sku) => swap(picking, sku)} /></div>
      ) : options.length ? (
        <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto">
          {options.map((p) => (
            <button key={p.id} type="button" onClick={() => { const sku = skuFor(p, r.variant.size); if (sku) swap(p, sku); else setPicking(p); }} className="w-[104px] shrink-0 text-left">
              <span className="relative block aspect-square overflow-hidden bg-studio"><ProductImage product={p} sizes="104px" /></span>
              <span className="mt-1.5 line-clamp-2 text-[12px] leading-snug">{p.name}</span>
              <span className="text-[12px] tabular-nums text-stone">{inr(p.price)}</span>
            </button>
          ))}
        </div>
      ) : <p className="mt-3 text-[13px] text-stone">Nothing similar is in stock right now.</p>)}
    </li>
  );
}

/** Pieces that would finish what's in the bag, chosen by the same rules Muse uses. */
function CompleteBag() {
  const { merchant, log, settings } = useStore();
  const shop = useShop();
  const skuFor = useSkuFor();
  const [picking, setPicking] = useState<string | null>(null);
  const { rows } = shop.priced;
  const suggestions = useMemo(() => {
    const have = new Map(rows.map((r) => [r.product.slot, r.product]));
    const missing = CORE_SLOTS.filter((s) => !have.has(s));
    const lead = have.get("top") ?? have.get("bottom") ?? rows.at(-1)?.product;
    if (!missing.length || !lead) return [];
    const brief = applyProfile({ ...briefAround(lead), pinned: CORE_SLOTS.flatMap((s) => have.get(s)?.id ?? []) }, shop.styling, merchant.sizing);
    const pool = [...have.values()].reduce((all, p) => (all.some((x) => x.id === p.id) ? all : [...all, p]), recommendableWith(merchant, lead));
    const found = buildOutfits(brief, pool).outfits.flatMap((o) => o.items.filter((p) => missing.includes(p.slot)));
    return [...new Map(found.map((p) => [p.id, p])).values()].slice(0, 4);
  }, [rows, merchant, shop.styling]);
  if (!suggestions.length || settings.paused) return null;

  const add = (p: Product, sku: string) => {
    if (shop.add([sku]).length) return shop.notify(`${p.name} just sold out in that size.`);
    log("add_item", { id: p.id, sku, from: "bag" });
    setPicking(null);
  };
  const chosen = suggestions.find((p) => p.id === picking);
  return (
    <section className="muse my-4 rounded-2xl bg-linen p-4 text-ink" aria-label="Complete the look">
      <p className="flex items-center gap-2 text-[15px] font-medium"><AssistantMark size={20} /> Complete the look</p>
      <p className="mt-0.5 text-[13px] text-graphite">Picked to go with what&apos;s in your bag.</p>
      <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto">
        {suggestions.map((p) => (
          <div key={p.id} className="w-[124px] shrink-0">
            <span className="relative block aspect-square overflow-hidden rounded-lg bg-studio"><ProductImage product={p} sizes="124px" /></span>
            <p className="mt-1.5 line-clamp-2 min-h-[33px] text-[12px] leading-snug">{p.name}</p>
            <p className="text-[12px] tabular-nums text-stone">{inr(p.price)}</p>
            <button type="button" aria-label={`Add ${p.name}`} onClick={() => { const sku = skuFor(p); if (sku) add(p, sku); else setPicking(p.id); }} className="mt-1.5 min-h-10 w-full border border-ink text-[13px] hover:bg-ink hover:text-paper">Add</button>
          </div>
        ))}
      </div>
      {chosen && <div className="mt-3 text-[13px]"><p>Which size of the {chosen.name}?</p><SizePick product={chosen} onPick={(sku) => add(chosen, sku)} /></div>}
    </section>
  );
}

export function BagView() {
  const { settings } = useStore();
  const shop = useShop();
  const { rows, savings, total, payable, errors } = shop.priced;

  if (!rows.length && !errors.length)
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-[32px]">Your bag is empty.</p>
        <p className="mt-2 max-w-xs text-[14px] text-graphite">Tell <AssistantName /> what you&apos;re dressing for and it will put a look together.</p>
        <button type="button" onClick={() => shop.openMuse()} className="mt-6 min-h-12 bg-ink px-6 text-[13px] tracking-[0.06em] text-paper">
          Style with <AssistantName />
        </button>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-7">
        {!settings.paused && (
          <button type="button" onClick={() => shop.openMuse()} className="flex min-h-12 w-full items-center gap-2 border-b border-line text-left text-[14px] text-clay">
            <AssistantMark size={20} /> <span className="flex-1">Back to styling. Your bag stays as it is.</span> <ArrowRightIcon size={16} />
          </button>
        )}
        {/* On a wide screen the figure already stands beside the bag. */}
        {settings.tryOn && rows.length > 0 && (
          <div className="muse pt-4 text-ink min-[1100px]:hidden">
            <button type="button" onClick={() => shop.showBagOnFigure()} className="flex min-h-13 w-full items-center gap-3 border border-line bg-linen px-4 py-2.5 text-left hover:border-clay">
              <AssistantMark size={26} />
              <span className="flex-1 text-[14px] font-medium">See your bag on {shop.profile ? "your" : "a"} figure</span>
              <ArrowRightIcon size={18} />
            </button>
          </div>
        )}
        <ul className="divide-y divide-line">{rows.map((r) => <Row key={r.sku} row={r} />)}</ul>
        <CompleteBag />
      </div>
      <div className="space-y-2 border-t border-line bg-paper px-5 py-5 sm:px-7">
        <FreeDelivery total={payable} />
        {errors.length > 0 && (
          <div className="flex items-start justify-between gap-3 text-[13px] text-alert" role="alert">
            <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            <button type="button" onClick={shop.fixBag} className="min-h-9 shrink-0 font-medium underline underline-offset-4">Update my bag</button>
          </div>
        )}
        <div className="flex justify-between text-[14px] text-graphite">
          <span>Subtotal</span>
          <span className="tabular-nums">{inr(total)}</span>
        </div>
        {savings.map((s) => (
          <div key={s.edit.id} className="flex justify-between text-[14px] text-moss">
            <span>{s.edit.name} · set saving</span>
            <span className="tabular-nums">−{inr(s.saving)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1 text-[18px]">
          <span>Total</span>
          <span className="tabular-nums">{inr(payable)}</span>
        </div>
        <button
          type="button"
          onClick={shop.openCheckout}
          disabled={errors.length > 0 || !rows.length}
          className="mt-2 min-h-13 w-full bg-ink py-4 text-[13px] tracking-[0.08em] text-paper uppercase transition hover:bg-graphite disabled:opacity-40"
        >
          Checkout · {inr(payable)}
        </button>
      </div>
    </div>
  );
}

function FreeDelivery({ total }: { total: number }) {
  const freeOver = useStore().merchant.delivery.freeOver;
  const left = freeOver - total;
  return (
    <div className="pb-2">
      <p className="text-[13px] text-graphite">
        {left > 0 ? (
          <>
            Add <span className="tabular-nums text-ink">{inr(left)}</span> more for free delivery.
          </>
        ) : (
          "Free delivery unlocked."
        )}
      </p>
      <div className="mt-2 h-1 bg-sand" role="progressbar" aria-label="Towards free delivery" aria-valuemin={0} aria-valuemax={freeOver} aria-valuenow={Math.min(total, freeOver)}>
        <div className="h-full bg-moss transition-[width] duration-500" style={{ width: `${Math.min(100, (total / freeOver) * 100)}%` }} />
      </div>
    </div>
  );
}
