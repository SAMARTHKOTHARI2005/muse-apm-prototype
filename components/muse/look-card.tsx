"use client";
// One look: a board of pieces, the stylist's note, swaps, sizes and the budget, all priced from the catalogue.
import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { CheckIcon, PlusIcon } from "@/components/ui/icons";
import { getProduct, merchantOf, totalFor } from "@/lib/catalogue";
import { inr } from "@/lib/explain";
import { alternatives } from "@/lib/swaps";
import type { Brief, LookView, Product } from "@/lib/types";

const PREFERRED = ["M", "32", "40", "9", "OS"];

function defaultSku(p: Product, mine?: string): string | null {
  const inStock = p.variants.filter((v) => v.stock > 0);
  return (inStock.find((v) => v.size === mine) ?? inStock.find((v) => PREFERRED.includes(v.size)) ?? inStock[0])?.sku ?? null;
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

export function LookCard({
  look,
  index,
  brief,
  onChange,
  onAdd,
  onTryOn,
  refine,
}: {
  look: LookView;
  index: number;
  brief: Brief;
  onChange: (next: LookView, swapped: { from: string; to: string }) => void;
  onAdd: (skus: string[], look: LookView) => void;
  onTryOn: (look: LookView) => void;
  /** Present while Muse can still adjust this look by conversation. */
  refine?: { selected: boolean; pinned: string[]; onPin: (id: string) => void; onRefine: () => void };
}) {
  const items = useMemo(() => look.ids.map((id) => getProduct(id)).filter((p): p is Product => !!p), [look.ids]);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [sizing, setSizing] = useState(false);
  const [sizes, setSizes] = useState<Record<string, string | null>>({});

  const listTotal = totalFor(look.ids);
  const total = look.edit ? look.edit.price : listTotal;
  const left = brief.budget === null ? null : brief.budget - total;
  const used = brief.budget ? Math.min(1, total / brief.budget) : 0;

  const swap = (index: number, to: Product) => {
    const from = look.ids[index];
    const ids = look.ids.map((id, i) => (i === index ? to.id : id));
    // A swap breaks the merchant's set, so the set price goes with it. Words stay; the change is shown on the row.
    onChange({ ...look, ids, edit: undefined }, { from, to: to.id });
    setSwapping(null);
  };

  const chosen = items.map((p) => (p.id in sizes ? sizes[p.id] : defaultSku(p, brief.sizes?.[p.slot])));

  return (
    <article className={`animate-rise overflow-hidden rounded-[2px] border bg-white transition-colors ${refine?.selected ? "border-ink" : "border-line"}`} style={{ animationDelay: `${index * 90}ms` }}>
      <div className="relative">
        <LookBoard items={items} />
        {look.edit && (
          <span className="absolute left-3 top-3 bg-ink px-2.5 py-1.5 text-[12px] tracking-[0.12em] text-paper uppercase">
            {merchantOf(look.ids[0])?.name} Edit · {look.edit.discountPct}% off as a set
          </span>
        )}
      </div>

      <div className="px-5 pb-5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow text-stone">Look 0{index + 1}</p>
          {refine && (
            <button type="button" onClick={refine.onRefine} aria-pressed={refine.selected} className="-mr-2 min-h-9 px-2 text-[13px] text-clay underline-offset-4 hover:underline">
              {refine.selected ? "Refining this one" : "Refine this one"}
            </button>
          )}
        </div>
        <h4 className="mt-1 font-display text-[28px] leading-tight">{look.title}</h4>
        <p className="mt-1.5 text-[14px] leading-relaxed text-graphite">{look.note}</p>

        <ul className="mt-4 divide-y divide-line border-y border-line">
          {items.map((p, i) => {
            const alts = swapping === i ? alternatives(look.ids, i, brief) : null;
            return (
              <li key={p.id} className="py-3">
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-studio">
                    <ProductImage product={p} sizes="56px" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">{p.name}</p>
                    <p className="text-[12px] capitalize text-stone">
                      {p.colour} · {p.category}
                    </p>
                    {refine && !sizing && (
                      <button
                        type="button"
                        aria-pressed={refine.pinned.includes(p.id)}
                        aria-label={`${refine.pinned.includes(p.id) ? "Stop keeping" : "Keep"} the ${p.name}`}
                        onClick={() => refine.onPin(p.id)}
                        className={`mt-1.5 inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[12px] transition ${refine.pinned.includes(p.id) ? "border-moss bg-moss text-paper" : "border-edge hover:border-ink"}`}
                      >
                        {refine.pinned.includes(p.id) ? <CheckIcon size={13} /> : <PlusIcon size={13} />} {refine.pinned.includes(p.id) ? "Keeping" : "Keep"}
                      </button>
                    )}
                    {sizing && (
                      <div className="mt-2 flex flex-wrap gap-1" role="radiogroup" aria-label={`Size for ${p.name}`}>
                        {p.variants.map((v) => (
                          <button
                            key={v.sku}
                            type="button"
                            role="radio"
                            aria-checked={chosen[i] === v.sku}
                            disabled={v.stock === 0}
                            onClick={() => setSizes((s) => ({ ...s, [p.id]: v.sku }))}
                            className={`min-h-10 min-w-10 border px-2.5 text-[13px] transition disabled:cursor-not-allowed disabled:text-stone/50 disabled:line-through ${
                              chosen[i] === v.sku ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"
                            }`}
                          >
                            {v.size}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[14px] tabular-nums">{inr(p.price)}</p>
                    {!sizing && (
                      <button
                        type="button"
                        onClick={() => setSwapping(swapping === i ? null : i)}
                        aria-expanded={swapping === i}
                        className="-mr-1 mt-0.5 px-1 py-1.5 text-[13px] text-clay underline-offset-4 hover:underline"
                      >
                        {swapping === i ? "Keep this" : "Swap"}
                      </button>
                    )}
                  </div>
                </div>

                {alts && (
                  <div className="animate-fade mt-3">
                    {alts.options.length ? (
                      <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1">
                        {alts.options.map((alt) => {
                          const delta = alt.price - p.price;
                          return (
                            <button
                              key={alt.id}
                              type="button"
                              onClick={() => swap(i, alt)}
                              className="group w-[118px] shrink-0 text-left"
                            >
                              <div className="relative aspect-square overflow-hidden bg-studio ring-ink transition group-hover:ring-1">
                                <ProductImage product={alt} sizes="118px" />
                              </div>
                              <p className="mt-1.5 line-clamp-2 text-[12px] leading-snug">{alt.name}</p>
                              <p className="text-[12px] tabular-nums text-stone">
                                {inr(alt.price)}{" "}
                                <span className={delta > 0 ? "text-graphite" : "text-moss"}>
                                  ({delta > 0 ? "+" : "−"}
                                  {inr(Math.abs(delta))})
                                </span>
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[13px] text-stone">Nothing else in stock suits this look within your budget.</p>
                    )}
                    {alts.overBudget > 0 && (
                      <p className="mt-1 text-[12px] text-stone">
                        {alts.overBudget} more {alts.overBudget === 1 ? "option would" : "options would"} take you over budget, so I&apos;ve left{" "}
                        {alts.overBudget === 1 ? "it" : "them"} out.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex items-end justify-between">
          <div>
            <p className="text-[12px] text-stone">{look.edit ? "Set price" : "Total"}</p>
            <p className="text-[20px] tabular-nums">
              {inr(total)}
              {look.edit && <span className="ml-2 text-[14px] text-stone line-through">{inr(listTotal)}</span>}
            </p>
          </div>
          {left !== null && (
            <p className={`text-[13px] tabular-nums ${left < 0 ? "text-alert" : "text-moss"}`}>
              {left >= 0 ? `${inr(left)} under budget` : `${inr(-left)} over budget`}
            </p>
          )}
        </div>
        {brief.budget !== null && (
          <div className="mt-2 h-[3px] bg-sand" aria-hidden>
            <div className="h-full bg-moss transition-[width] duration-500" style={{ width: `${used * 100}%` }} />
          </div>
        )}

        <div className="mt-5 flex gap-2">
          {sizing ? (
            <>
              <button
                type="button"
                disabled={chosen.some((s) => !s)}
                onClick={() => {
                  onAdd(chosen.filter((s): s is string => !!s), look);
                  setSizing(false);
                }}
                className="flex-1 bg-ink px-4 py-3.5 text-[13px] tracking-[0.06em] text-paper transition hover:bg-graphite disabled:opacity-40"
              >
                Add {items.length} pieces · {inr(total)}
              </button>
              <button type="button" onClick={() => setSizing(false)} className="border border-line px-4 text-[13px] hover:border-ink">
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
                className="flex-1 bg-ink px-4 py-3.5 text-[13px] tracking-[0.06em] text-paper transition hover:bg-graphite"
              >
                Choose sizes & add the look
              </button>
              <button
                type="button"
                onClick={() => onTryOn(look)}
                className="border border-ink px-4 text-[13px] tracking-[0.04em] transition hover:bg-ink hover:text-paper"
              >
                On my figure
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
