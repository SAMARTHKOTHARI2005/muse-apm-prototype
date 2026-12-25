"use client";
// What's in the bag, on the shopper's figure. Beside the bag on a wide screen, and as a sheet from anywhere else.
import { AssistantMark } from "@/components/muse/assistant-mark";
import Link from "next/link";
import { useRef, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { useStore } from "@/components/shop/store-context";
import { CloseIcon } from "@/components/ui/icons";
import { getProduct } from "@/lib/catalogue";
import { useDialog } from "@/lib/client/use-dialog";
import { inr } from "@/lib/explain";
import { BLANK_PROFILE } from "@/lib/profile";
import type { Slot } from "@/lib/types";
import { wornFrom } from "@/lib/worn";
import { Figure } from "./figure";
import { roomHref } from "./figure-sheet";

const KIND: Record<Slot, string> = { top: "Tops", bottom: "Trousers", footwear: "Shoes", layer: "Jackets", accessory: "Accessories" };

function useBagLook(first: string[]) {
  const { merchant } = useStore();
  const shop = useShop();
  const [picks, setPicks] = useState<string[]>(first);
  const worn = wornFrom(merchant, shop.priced.rows.map((r) => r.product.id), picks);
  /** The latest pick for a slot comes last, and wins. */
  const pick = (id: string) => setPicks((p) => [...p.filter((x) => getProduct(x)?.slot !== getProduct(id)?.slot), id]);
  return { shop, worn, pick };
}

function Details({ worn, pick }: Pick<ReturnType<typeof useBagLook>, "worn" | "pick">) {
  const borrowed = worn.borrowed.map((id) => getProduct(id)!.name.toLowerCase());
  return (
    <>
      {worn.choices.map((c) => (
        <fieldset key={c.slot} className="mt-4 first:mt-0">
          <legend className="text-[13px] text-graphite">{KIND[c.slot]} in your bag</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {c.ids.map((id) => {
              const p = getProduct(id)!, on = worn.ids.includes(id);
              return (
                <button key={id} type="button" aria-pressed={on} aria-label={`Wear the ${p.name}`} title={p.name} onClick={() => pick(id)} className={`relative h-16 w-16 overflow-hidden border bg-studio ${on ? "border-clay ring-2 ring-clay" : "border-line hover:border-ink"}`}>
                  <ProductImage product={p} sizes="64px" />
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {borrowed.length > 0 && <p className="mt-4 text-[13px] leading-relaxed text-graphite first:mt-0">Shown with {borrowed.join(" and ")} to complete the look. {borrowed.length > 1 ? "They aren't" : "It isn't"} in your bag.</p>}
    </>
  );
}

/** The column beside the bag. */
export function BagAside() {
  const { widget } = useStore().settings;
  const { shop, worn, pick } = useBagLook([]);
  if (!worn.ids.length) return null;
  return (
    <aside aria-label="Your bag on your figure" className={`muse animate-fade absolute inset-y-0 ${widget.side === "left" ? "left-(--panel)" : "right-(--panel)"} hidden w-[min(420px,calc(100vw-var(--panel)-40px))] flex-col bg-paper min-[1100px]:flex`}>
      <Figure ids={worn.ids} profile={shop.profile ?? BLANK_PROFILE} className="min-h-0 flex-1" />
      <div className="max-h-[42%] shrink-0 overflow-y-auto border-t border-line bg-paper px-5 py-4 text-ink">
        <p className="mb-3 flex items-center gap-2 text-[14px] font-medium">
          <AssistantMark size={20} /> Your bag, on {shop.profile ? "your" : "an average"} figure
        </p>
        <Details worn={worn} pick={pick} />
        <Link href={roomHref(worn.ids)} onClick={shop.close} className="mt-4 inline-block min-h-6 text-[13px] text-clay underline underline-offset-4">
          Mix and change it
        </Link>
      </div>
    </aside>
  );
}

export function BagSheet({ first, onClose }: { first: string[]; onClose: () => void }) {
  const { shop, worn, pick } = useBagLook(first);
  const panel = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panel);
  const mine = worn.ids.filter((id) => !worn.borrowed.includes(id)).map((id) => getProduct(id)!);
  return (
    <div className="muse fixed inset-0 z-[120] flex items-end justify-center text-ink sm:items-center sm:p-6">
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="animate-fade absolute inset-0 rounded-none bg-ink/55" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="bag-figure-title" className="animate-rise relative flex max-h-[94dvh] w-full flex-col overflow-y-auto rounded-t-3xl bg-paper outline-none sm:h-[min(720px,88dvh)] sm:max-w-[820px] sm:flex-row sm:overflow-hidden sm:rounded-3xl">
        <Figure ids={worn.ids} profile={shop.profile ?? BLANK_PROFILE} className="h-[50dvh] shrink-0 sm:h-full sm:w-[400px]" />
        <div className="flex flex-1 flex-col p-5 sm:overflow-y-auto sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[13px] text-stone">
                <AssistantMark size={20} /> On {shop.profile ? "your" : "an average"} figure
              </p>
              <h3 id="bag-figure-title" className="mt-2 font-display text-[28px] leading-tight">
                What&apos;s in your bag
              </h3>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center border border-edge hover:border-ink">
              <CloseIcon size={18} />
            </button>
          </div>
          <ul className="my-4 space-y-1.5 text-[14px] text-graphite">
            {mine.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span>{p.name}</span>
                <span className="tabular-nums">{inr(p.price)}</span>
              </li>
            ))}
          </ul>
          <Details worn={worn} pick={pick} />
          <p className="mt-4 text-[13px] leading-relaxed text-stone">A style preview, not a fit prediction. Turn the figure to see the sides and back, which are rebuilt from the front photo.</p>
          <div className="mt-auto grid gap-2 pt-5">
            <button type="button" onClick={() => { onClose(); shop.openBag(); }} className="min-h-12 bg-ink px-4 text-[14px] font-medium text-paper hover:bg-graphite">
              Go to bag
            </button>
            <Link href={roomHref(worn.ids)} onClick={() => { onClose(); shop.close(); }} className="flex min-h-12 items-center justify-center border border-edge px-4 text-[14px] hover:border-ink">
              Mix and change it
            </Link>
            {!shop.profile && (
              <button type="button" onClick={() => { onClose(); shop.editProfile(); }} className="min-h-11 text-[13px] text-clay underline underline-offset-4">
                Make this figure mine
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
