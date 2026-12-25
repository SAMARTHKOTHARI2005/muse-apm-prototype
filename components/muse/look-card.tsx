"use client";
// One look: a board of pieces, the stylist's note, and a way to keep, swap or remove each one. All priced from the catalogue.
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useStore } from "@/components/shop/store-context";
import { useShop } from "@/components/shop/shop-provider";
import { useSavedLooks } from "@/components/shop/use-saved-looks";
import { CheckIcon, HeartIcon } from "@/components/ui/icons";
import Link from "next/link";
import { productHref } from "@/components/product/product-card";
import { getProduct, isAvailable, merchantOf, totalFor } from "@/lib/catalogue";
import { OCCASIONS } from "@/lib/occasions";
import { explainLook, inr, lookTitle } from "@/lib/explain";
import { garmentFor } from "@/lib/figure";
import { recommendSizes } from "@/lib/profile";
import { alternatives, cheaperSwap, type Want } from "@/lib/swaps";
import type { Brief, LookView, Product } from "@/lib/types";


/** Their size, or the only one there is. Otherwise nothing: a guessed size is a return waiting to happen. */
function defaultSku(p: Product, mine?: string): string | null {
  const inStock = p.variants.filter((v) => v.stock > 0);
  return (inStock.find((v) => v.size === mine) ?? (inStock.length === 1 ? inStock[0] : undefined))?.sku ?? null;
}


export function LookBoard({ items, className = "" }: { items: Product[]; className?: string }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  if (items.length === 1)
    return (
      <div className={`relative aspect-square overflow-hidden bg-studio ${className}`}>
        <ProductImage product={lead} sizes="(max-width: 640px) 90vw, 520px" />
      </div>
    );
  return (
    <div className={`grid aspect-[3/2] grid-cols-[2fr_1fr] gap-[3px] overflow-hidden bg-paper ${className}`}>
      <div className="relative overflow-hidden bg-studio">
        <ProductImage product={lead} sizes="(max-width: 640px) 55vw, 300px" />
      </div>
      <div className={`grid gap-[3px] ${rest.length > 2 ? "grid-cols-2" : ""}`} style={{ gridTemplateRows: `repeat(${Math.min(rest.length, 2)}, 1fr)` }}>
        {rest.slice(0, rest.length > 2 ? 4 : 2).map((p) => (
          <div key={p.id} className="relative overflow-hidden bg-studio">
            <ProductImage product={p} sizes="(max-width: 640px) 40vw, 220px" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** What a shopper did to one piece. `to` is null when they took it out. */
export interface PieceChange {
  from: string;
  to: string | null;
}

const WANTS: { id: Want; label: string }[] = [
  { id: "any", label: "Best match" },
  { id: "cheaper", label: "Cheaper" },
  { id: "colour", label: "Another colour" },
  { id: "dressier", label: "Dressier" },
  { id: "relaxed", label: "More relaxed" },
];
const textButton = "min-h-9 text-[13px] text-clay underline-offset-4 hover:underline";

export function LookCard({
  look,
  index,
  brief,
  onChange,
  onAdd,
  onTryOn,
  refine,
  heading,
}: {
  look: LookView;
  index: number;
  brief: Brief;
  onChange: (next: LookView, change: PieceChange) => void;
  onAdd: (skus: string[], look: LookView) => void;
  onTryOn: (look: LookView) => void;
  /** Present while Muse can still adjust this look by conversation. */
  refine?: { selected: boolean; pinned: string[]; onPin: (id: string) => void; onRefine: () => void };
  heading?: string;
}) {
  const items = look.ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
  const hearts = useSavedLooks();
  const shop = useShop();
  const { close } = shop;
  const { log, settings, merchant, assistant } = useStore();
  const [swapping, setSwapping] = useState<number | null>(null);
  const [want, setWant] = useState<Want>("any");
  const [sizing, setSizing] = useState(false);
  const [sizes, setSizes] = useState<Record<string, string | null>>({});
  const [undo, setUndo] = useState<{ name: string; was: LookView } | null>(null);
  const [lowering, setLowering] = useState(false);

  const listTotal = totalFor(look.ids);
  const total = look.edit ? look.edit.price : listTotal;
  const left = brief.budget === null ? null : brief.budget - total;
  const over = left !== null && left < 0;
  const used = brief.budget ? Math.min(1, total / brief.budget) : 0;
  const saver = useMemo(() => (over || lowering ? cheaperSwap(look.ids, brief) : null), [over, lowering, look.ids, brief]);
  const saved = hearts.isSaved(look.ids);

  /** The look with other pieces in it. The name and note described the old ones, and the set price was for them too. */
  const rebuilt = (ids: string[]): LookView => {
    const now = ids.map(getProduct).filter((p): p is Product => !!p);
    return { ...look, ids, edit: undefined, title: lookTitle(now), note: explainLook(now, brief).join(" ") };
  };
  const swap = (i: number, to: Product) => {
    setUndo(null);
    log("swap", { from: look.ids[i], to: to.id, with: look.ids.filter((_, j) => j !== i) });
    onChange(rebuilt(look.ids.map((id, j) => (j === i ? to.id : id))), { from: look.ids[i], to: to.id });
    setSwapping(null);
  };
  const remove = (i: number, p: Product) => {
    setUndo({ name: p.name, was: look });
    log("piece_removed", { id: p.id });
    setSwapping(null);
    onChange(rebuilt(look.ids.filter((_, j) => j !== i)), { from: p.id, to: null });
  };
  const restore = () => {
    if (!undo) return;
    const back = undo.was.ids.find((id) => !look.ids.includes(id))!;
    onChange(undo.was, { from: back, to: back });
    setUndo(null);
  };

  // Sizes they added after this look was made count too.
  const mine: Brief["sizes"] = { ...brief.sizes, ...(shop.profile ? recommendSizes(shop.profile, merchant.sizing) : {}) };
  const chosen = items.map((p) => (p.id in sizes ? sizes[p.id] : defaultSku(p, mine[p.slot])));
  const unpicked = items.filter((p, i) => !chosen[i] && isAvailable(p)).length;

  return (
    <article className={`muse animate-rise overflow-hidden rounded-2xl border bg-white text-ink transition-colors ${refine?.selected ? "border-clay" : "border-line"}`} style={{ animationDelay: `${index * 90}ms` }}>
      <div className="relative">
        <LookBoard items={items} />
        {look.edit && (
          <span className="absolute left-3 top-3 bg-ink px-2.5 py-1.5 text-[12px] text-paper">
            {merchantOf(look.ids[0])?.name} Edit · {look.edit.discountPct}% off as a set
          </span>
        )}
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? `Remove ${look.title} from saved looks` : `Save ${look.title}`}
          onClick={() => hearts.toggle(look, brief.occasion ?? items[0].occasions[0] ?? "casual", heading ?? (brief.occasion ? `For ${OCCASIONS[brief.occasion].label}` : `Styled by ${assistant}`))}
          className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center bg-paper/95 transition hover:bg-paper ${saved ? "text-alert" : ""}`}
        >
          <HeartIcon size={19} filled={saved} />
        </button>
      </div>

      <div className="px-5 pb-5 pt-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-3 text-[13px] text-stone">
              Look {index + 1}
              {refine && (
                <button type="button" onClick={refine.onRefine} aria-pressed={refine.selected} className="min-h-8 text-clay underline-offset-4 hover:underline">
                  {refine.selected ? "Refining this one" : "Refine this one"}
                </button>
              )}
            </p>
            <h4 className="font-display text-[26px] leading-tight">{look.title}</h4>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[24px] font-medium leading-tight tabular-nums tracking-[-0.02em]">{inr(total)}</p>
            {look.edit && <p className="text-[13px] text-stone line-through tabular-nums">{inr(listTotal)}</p>}
            {left !== null && <p className={`text-[13px] tabular-nums ${over ? "font-medium text-alert" : "text-moss"}`}>{over ? `${inr(-left)} over budget` : `${inr(left)} under budget`}</p>}
          </div>
        </div>
        {brief.budget !== null && (
          <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-sand" aria-hidden>
            <div className={`h-full ${over ? "bg-alert" : "bg-moss"}`} style={{ width: `${used * 100}%` }} />
          </div>
        )}
        <p className="mt-3 text-[14px] leading-relaxed text-graphite">{look.note}</p>

        <ul className="mt-4 divide-y divide-line border-y border-line">
          {items.map((p, i) => {
            const alts = swapping === i ? alternatives(look.ids, i, brief, 6, want) : null;
            const kept = refine?.pinned.includes(p.id);
            const stocked = p.variants.filter((v) => v.stock > 0).map((v) => v.size);
            return (
              <li key={p.id} className="py-3.5">
                <div className="flex gap-3.5">
                  <Link href={productHref(p)} onClick={close} aria-label={`See ${p.name}`} className="relative h-[84px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-studio">
                    <ProductImage product={p} sizes="72px" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <Link href={productHref(p)} onClick={close} className="text-[14px] leading-snug underline-offset-4 hover:underline">{p.name}</Link>
                      <p className="shrink-0 text-[14px] tabular-nums">{p.compareAt && <span className="mr-1.5 text-[12px] text-stone line-through">{inr(p.compareAt)}</span>}{inr(p.price)}</p>
                    </div>
                    <p className="text-[12px] text-stone">
                      <span className="capitalize">{p.colour}</span>
                      {" · "}
                      {!isAvailable(p) ? <span className="text-alert">Sold out just now. Swap it for another.</span> : stocked[0] === "OS" ? "One size" : <>In stock: {stocked.map((s, n) => <span key={s} className={s === mine[p.slot] ? "font-medium text-moss" : ""}>{n ? ", " : ""}{s}</span>)}</>}
                    </p>
                    {sizing ? (
                      <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Size for ${p.name}`}>
                        {p.variants.map((v) => (
                          <button
                            key={v.sku}
                            type="button"
                            role="radio"
                            aria-checked={chosen[i] === v.sku}
                            disabled={v.stock === 0}
                            onClick={() => setSizes((s) => ({ ...s, [p.id]: v.sku }))}
                            className={`min-h-10 min-w-10 border px-2.5 text-[13px] transition disabled:cursor-not-allowed disabled:text-stone/50 disabled:line-through ${chosen[i] === v.sku ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"}`}
                          >
                            {v.size}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-1 flex flex-wrap items-center gap-x-4">
                        {refine && (
                          <button type="button" aria-pressed={kept} aria-label={`${kept ? "Stop keeping" : "Keep"} the ${p.name}`} onClick={() => refine.onPin(p.id)} className={`inline-flex min-h-9 items-center gap-1 text-[13px] ${kept ? "font-medium text-moss" : "text-clay underline-offset-4 hover:underline"}`}>
                            {kept && <CheckIcon size={14} />} {kept ? "Keeping" : "Keep"}
                          </button>
                        )}
                        <button type="button" aria-label={`Swap the ${p.name}`} aria-expanded={swapping === i} onClick={() => { setWant("any"); setSwapping(swapping === i ? null : i); }} className={textButton}>
                          {swapping === i ? "Close" : "Swap"}
                        </button>
                        {items.length > 1 && (
                          <button type="button" aria-label={`Remove the ${p.name} from this look`} onClick={() => remove(i, p)} className={textButton}>
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {alts && (
                  <div className="animate-fade mt-3">
                    <div className="no-scrollbar -mx-5 mb-3 flex gap-1.5 overflow-x-auto px-5" role="group" aria-label="What to look for instead">
                      {WANTS.map((w) => (
                        <button key={w.id} type="button" aria-pressed={want === w.id} onClick={() => setWant(w.id)} className={`min-h-9 shrink-0 rounded-full px-3 text-[13px] ${want === w.id ? "bg-ink text-paper" : "bg-linen hover:bg-sand"}`}>
                          {w.label}
                        </button>
                      ))}
                    </div>
                    {alts.options.length ? (
                      <div className="no-scrollbar -mx-5 flex items-start gap-2.5 overflow-x-auto px-5 pb-1">
                        {alts.options.map((alt) => {
                          const delta = alt.price - p.price;
                          return (
                            <button key={alt.id} type="button" onClick={() => swap(i, alt)} className="group w-[118px] shrink-0 text-left">
                              <div className="relative aspect-square overflow-hidden rounded-lg bg-studio ring-clay transition group-hover:ring-2">
                                <ProductImage product={alt} sizes="118px" />
                              </div>
                              <p className="mt-1.5 line-clamp-2 text-[12px] leading-snug">{alt.name}</p>
                              <p className="text-[12px] tabular-nums text-stone">
                                {inr(alt.price)} {delta !== 0 && <span className={delta > 0 ? "text-graphite" : "text-moss"}>({delta > 0 ? "+" : "−"}{inr(Math.abs(delta))})</span>}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[13px] text-stone">{want === "any" ? "Nothing else in stock suits this look within your budget." : "Nothing like that in stock for this look. Try “Best match”."}</p>
                    )}
                    {alts.overBudget > 0 && (
                      <p className="mt-1.5 text-[12px] text-stone">
                        {alts.overBudget} more {alts.overBudget === 1 ? "option would" : "options would"} take you over budget, so {alts.overBudget === 1 ? "it isn't" : "they aren't"} shown.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {undo && (
          <p className="animate-fade mt-3 flex items-center justify-between gap-3 text-[13px] text-graphite" role="status">
            Took out the {undo.name}.
            <button type="button" onClick={restore} className={textButton}>Undo</button>
          </p>
        )}
        {saver ? (
          <div className="animate-fade mt-4 flex items-center gap-3 rounded-xl bg-linen p-3">
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-studio"><ProductImage product={saver.to} sizes="56px" /></span>
            <p className="min-w-0 flex-1 text-[13px] leading-snug">
              Swap the {getProduct(look.ids[saver.index])!.name} for the {saver.to.name} and save <span className="tabular-nums">{inr(saver.saving)}</span>.
            </p>
            <button type="button" onClick={() => swap(saver.index, saver.to)} className="min-h-10 shrink-0 bg-ink px-3.5 text-[13px] text-paper hover:bg-graphite">Swap</button>
          </div>
        ) : lowering ? (
          <p className="mt-3 text-[13px] text-stone">These are already the lowest-priced pieces that suit this look.</p>
        ) : (
          <button type="button" onClick={() => setLowering(true)} className={`mt-2 ${textButton}`}>Lower the total</button>
        )}

        <div className="mt-4 flex gap-2">
          {sizing ? (
            <>
              <button
                type="button"
                disabled={chosen.some((s) => !s)}
                onClick={() => {
                  onAdd(chosen.filter((s): s is string => !!s), look);
                  setSizing(false);
                }}
                className="min-h-12 flex-1 bg-ink px-4 text-[14px] font-medium text-paper transition hover:bg-graphite disabled:opacity-40"
              >
                {unpicked ? `Pick ${unpicked === 1 ? "one more size" : `${unpicked} sizes`}` : <>Add {items.length} {items.length === 1 ? "piece" : "pieces"} · {inr(total)}</>}
              </button>
              <button type="button" onClick={() => setSizing(false)} className="min-h-12 border border-line px-4 text-[14px] hover:border-ink">
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setSwapping(null);
                  setSizing(true);
                }}
                className="min-h-12 flex-1 bg-ink px-4 text-[14px] font-medium text-paper transition hover:bg-graphite"
              >
                Choose sizes and add
              </button>
              {settings.tryOn && look.ids.some(garmentFor) && (
                <button type="button" onClick={() => onTryOn(look)} className="min-h-12 border border-ink px-5 text-[14px] transition hover:bg-ink hover:text-paper">
                  Try it on
                </button>
              )}
            </>
          )}
        </div>
        {sizing && items.some((p) => !isAvailable(p)) && <p className="mt-2 text-[13px] text-alert">One piece is sold out in every size. Swap or remove it to add the rest.</p>}
      </div>
    </article>
  );
}
