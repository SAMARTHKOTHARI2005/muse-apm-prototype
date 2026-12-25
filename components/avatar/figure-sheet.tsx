"use client";
// One look on the shopper's figure or their own photo, over whatever page they are on. Pieces can be changed and the preview follows.
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { useShop } from "@/components/shop/shop-provider";
import { useStore } from "@/components/shop/store-context";
import { CloseIcon } from "@/components/ui/icons";
import { getProduct, merchantOf, totalFor } from "@/lib/catalogue";
import { useDialog } from "@/lib/client/use-dialog";
import { inr } from "@/lib/explain";
import { applyProfile, BLANK_PROFILE } from "@/lib/profile";
import { alternatives, type Want } from "@/lib/swaps";
import { briefAround } from "@/lib/turn";
import type { LookView, Product } from "@/lib/types";
import { Figure } from "./figure";
import { PhotoStage } from "./photo-stage";

export const roomHref = (ids: string[]) => `${merchantOf(ids[0])?.base ?? ""}/dressing-room?wear=${ids.map((id) => id.toLowerCase()).join(",")}`;

/** Figure or photo. The choice is shared, so it's the same in the sheet and the dressing room. */
export function StageSwitch() {
  const { onPhoto, setOnPhoto } = useShop();
  const { settings } = useStore();
  if (!settings.uploads) return null;
  return (
    <div role="group" aria-label="Show the look on" className="inline-flex rounded-full bg-linen p-1">
      {[false, true].map((photo) => (
        <button key={String(photo)} type="button" aria-pressed={onPhoto === photo} onClick={() => setOnPhoto(photo)} className={`min-h-9 px-4 text-[13px] ${onPhoto === photo ? "bg-ink text-paper" : "hover:bg-sand"}`} style={{ borderRadius: 99 }}>
          {photo ? "My photo" : "My figure"}
        </button>
      ))}
    </div>
  );
}

export function FigureSheet({ look, onClose }: { look: LookView; onClose: () => void }) {
  const { merchant, settings, log } = useStore();
  const shop = useShop();
  const panel = useRef<HTMLDivElement>(null);
  const [ids, setIds] = useState(look.ids);
  const [open, setOpen] = useState<{ index: number; want: Want } | null>(null);
  useDialog(true, onClose, panel);
  const items = ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
  const photo = shop.onPhoto && settings.uploads;
  const key = ids.join(",");
  const done = useCallback(() => log("try_on_done", { ids: key.split(","), on: photo ? "photo" : "figure" }), [log, key, photo]);

  const lead = items.find((p) => p.slot === "top") ?? items[0];
  const options = open ? alternatives(ids, open.index, { ...applyProfile(briefAround(lead), shop.styling, merchant.sizing), kinds: undefined }, 8, open.want).options : [];
  const changed = key !== look.ids.join(",");

  return (
    <div data-mode={settings.widget.mode} className="muse fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="animate-fade absolute inset-0 rounded-none bg-ink/55" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="figure-title" className="animate-rise relative flex max-h-[94dvh] w-full flex-col overflow-y-auto rounded-t-3xl bg-paper text-ink outline-none sm:h-[min(760px,90dvh)] sm:max-w-[920px] sm:flex-row sm:overflow-hidden sm:rounded-3xl">
        {photo ? <PhotoStage ids={ids} onDone={done} className="h-[62dvh] shrink-0 sm:h-full sm:w-[460px]" /> : <Figure ids={ids} profile={shop.profile ?? BLANK_PROFILE} onDone={done} className="h-[50dvh] shrink-0 sm:h-full sm:w-[460px]" />}
        <div className="flex min-w-0 flex-1 flex-col p-5 sm:overflow-y-auto sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <StageSwitch />
            <button type="button" onClick={onClose} aria-label="Close" className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center border border-edge hover:border-ink">
              <CloseIcon size={18} />
            </button>
          </div>
          <h3 id="figure-title" className="mt-4 font-display text-[28px] leading-tight">{changed ? "Your version" : look.title}</h3>
          <p className="mt-1 text-[20px] font-medium tabular-nums">{inr(!changed && look.edit ? look.edit.price : totalFor(ids))}</p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {items.map((p, index) => (
              <li key={p.slot} className="py-2.5">
                <div className="flex justify-between gap-3 text-[14px]"><span>{p.name}</span><span className="tabular-nums">{inr(p.price)}</span></div>
                <div className="flex gap-4">
                  {(["colour", "any"] as const).map((want) => {
                    const on = open?.index === index && open.want === want;
                    return <button key={want} type="button" aria-expanded={on} onClick={() => setOpen(on ? null : { index, want })} className="min-h-9 text-[13px] text-clay underline-offset-4 hover:underline">{want === "colour" ? "Other colours" : "Replace"}</button>;
                  })}
                </div>
                {open?.index === index && (options.length ? (
                  <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
                    {options.map((alt) => (
                      <button key={alt.id} type="button" onClick={() => { log("swap", { from: p.id, to: alt.id, with: ids.filter((id) => id !== p.id) }); setIds(ids.map((id) => (id === p.id ? alt.id : id))); setOpen(null); }} className="w-[84px] shrink-0 text-left">
                        <span className="relative block aspect-square overflow-hidden rounded-lg bg-studio"><ProductImage product={alt} sizes="84px" /></span>
                        <span className="mt-1 line-clamp-2 text-[12px] leading-snug">{alt.name}</span>
                        <span className="text-[12px] tabular-nums text-stone">{inr(alt.price)}</span>
                      </button>
                    ))}
                  </div>
                ) : <p className="pb-1 text-[13px] text-stone">Nothing else in stock suits this look.</p>)}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] leading-relaxed text-stone">A visual preview, not a promise of fit.{photo ? "" : " The figure is approximate, and its sides and back are rebuilt from each product's front photo."}</p>
          <div className="mt-auto grid gap-2 pt-5">
            <Link
              href={roomHref(ids)}
              onClick={() => {
                onClose();
                shop.close();
              }}
              className="flex min-h-12 items-center justify-center bg-ink px-4 text-[13px] text-paper hover:bg-graphite"
            >
              Choose sizes or compare
            </Link>
            {changed && <button type="button" onClick={() => setIds(look.ids)} className="min-h-11 text-[13px] text-clay underline underline-offset-4">Back to the original look</button>}
            {!photo && !shop.profile && (
              <button type="button" onClick={() => { onClose(); shop.editProfile("sizes"); }} className="min-h-12 border border-ink px-4 text-[13px] hover:bg-ink hover:text-paper">
                Make this figure mine
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
